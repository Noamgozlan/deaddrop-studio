#!/usr/bin/env python3
"""Post-render QA for a film (adapted from qa_video.py in video-director, MIT, Copyright (c) 2026 win4r; see THIRD_PARTY.md).
It reads <film>/data.json.

Usage:  python tools/qa_video.py <film> [--video path] [--out dir]
        defaults: video = <film>/out/<filmname>.mp4 (else out/video.mp4), out = <film>/qa

Writes <film>/qa/report.md + report.json, phone_sheet.jpg (1 fps, 360 px wide) and contact.jpg (one low-res frame per shot, 320 px wide).
Checks (data.json supplies CUTS, TRANS, SHOTS, WD, REALS):
  frame 0            not black / flat
  cuts vs plan       detected hard cuts matched to planned CUTS within 2 frames (planned cuts inside a TRANS window are soft: not expected)
  single-frame flashes (FAIL) and pops (WARN), ignoring detections inside TRANS windows and at the designed soft flashes (FLASH: stamps, with the 0.3 s jolt after them)
  frozen stretches   >= 1.0 s reported (WARN); FAIL only when a board, document or card shot holds > 2.0 s frozen
  dark share         one frame every 4 s; the share of frames with more than 60% of pixels under luma 28 (WARN over 10%; aim for a few %)
  loudness           integrated LUFS (PASS -15..-13) and true peak (FAIL above -1.0 dBTP)
  music level        from out/mix_windows.json (tools/mix.py): the median music level in the pauses under the speech level, PASS 12..14 dB
                     (target 13, voice-and-sound.md); the gap while speaking is shown as INFO
Needs ffmpeg/ffprobe on PATH, numpy and Pillow. Exit code 1 if any check FAILs.
"""
import argparse, json, math, re, subprocess, sys, tempfile, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ANALYSIS_W = 192


def run_bytes(cmd):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if r.returncode != 0:
        raise RuntimeError(f"{cmd[0]} failed: {r.stderr.decode(errors='replace')[-800:]}")
    return r.stdout


def run(cmd): return run_bytes(cmd).decode()


def probe(path):
    out = json.loads(run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", str(path)]))
    v = next((s for s in out["streams"] if s["codec_type"] == "video"), None)
    if v is None: raise RuntimeError("no video stream")
    num, den = (int(x) for x in v["r_frame_rate"].split("/"))
    return {"w": int(v["width"]), "h": int(v["height"]), "fps": num / den, "dur": float(out["format"]["duration"]),
            "audio": any(s["codec_type"] == "audio" for s in out["streams"])}


def frame_stats(path, info):
    aw = ANALYSIS_W; ah = max(2, int(round(aw * info["h"] / info["w"] / 2)) * 2); size = aw * ah
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"scale={aw}:{ah}:flags=area,format=gray", "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    mean, std, d, skip, frames = [], [], [], [], []; prev = prev2 = None
    while True:
        buf = proc.stdout.read(size)
        if len(buf) < size: break
        f = np.frombuffer(buf, np.uint8).reshape(ah, aw).astype(np.int16)
        frames.append(f.astype(np.uint8)); mean.append(float(f.mean())); std.append(float(f.std())); d.append(float(np.abs(f - prev).mean()) if prev is not None else 0.0)
        if prev2 is not None: skip.append(float(np.abs(f - prev2).mean()))   # skip[n] = |f[n+1] - f[n-1]| stored at n
        prev2, prev = prev, f
    proc.wait(); n = len(mean)
    skip = [math.nan] + skip + [math.nan] if n >= 2 else [math.nan] * n
    return {"n": n, "mean": np.array(mean), "std": np.array(std), "d": np.array(d), "skip": np.array(skip[:n]), "frames": frames}


def runs(mask):
    out, start = [], None
    for i, m in enumerate(mask):
        if m and start is None: start = i
        elif not m and start is not None: out.append((start, i)); start = None
    if start is not None: out.append((start, len(mask)))
    return out


def analyse_picture(st, fps, ignore, freeze, freeze_eps):
    """ignore(t) -> True for times inside a TRANS window or a glitch shot (flashes and pops there are designed)"""
    d, skip, n = st["d"], st["skip"], st["n"]; res = {}
    med = float(np.median(d[1:])) if n > 2 else 0.0
    t_flash = max(2.0, 4 * med)
    flashes = [i for i in range(1, n - 1) if d[i] > t_flash and d[i + 1] > t_flash and skip[i] < 0.35 * min(d[i], d[i + 1])]
    flash_frames = set(flashes) | {i + 1 for i in flashes}
    cuts = []
    for i in range(1, n):
        if i in flash_frames: continue
        lo, hi = max(1, i - 15), min(n, i + 16); local = np.concatenate([d[lo:i], d[i + 1:hi]]); lm = float(np.median(local)) if local.size else 0.0
        if d[i] > max(6.0, 3.5 * (lm + 0.5)): cuts.append(i)
    pops = [i for i in range(1, n - 1) if i not in flash_frames and i not in cuts and d[i] > 2.0 and d[i] > 3 * max(d[i - 1], d[i + 1])]
    # a freeze is a picture that never moves away from where the stretch began (anchored), so a slow camera drift is not a freeze:
    # 'moved' = the 99.5th percentile of |frame - anchor| exceeds 10 grey levels (some edges travelled at least ~1 analysis pixel)
    F = st["frames"]; frozen = []; a = 1
    for j in range(2, n + 1):
        moved = j == n or float(np.percentile(np.abs(F[j].astype(np.int16) - F[a]), 99.5)) > 10
        if moved:
            if (j - a) / fps >= freeze: frozen.append((a + 1, j))
            a = j
    res["frame0"] = {"mean": round(st["mean"][0], 1), "contrast": round(st["std"][0], 1)}
    res["flashes"] = [round(i / fps, 3) for i in flashes if not ignore(i / fps)]
    res["flashes_ignored"] = [round(i / fps, 3) for i in flashes if ignore(i / fps)]
    res["pops"] = [round(i / fps, 3) for i in pops if not ignore(i / fps)]
    res["cuts"] = [round(i / fps, 3) for i in cuts]
    res["frozen"] = [{"from": round((a - 1) / fps, 2), "to": round(b / fps, 2), "secs": round((b - a + 1) / fps, 2), "to_end": b >= n} for a, b in frozen]
    res["median_step"] = round(med, 3)
    return res


def compare_cuts(detected, planned, soft, fps):
    """planned: hard planned cut times; soft: planned cuts inside a TRANS window (not expected as hard cuts)"""
    tol = 2.0 / fps; matched, errs, missing = [], [], []
    for t in planned:
        near = min(detected, key=lambda c: abs(c - t)) if detected else None
        if near is not None and abs(near - t) <= tol + 1e-6: matched.append(t); errs.append(round((near - t) * fps, 2))
        else: missing.append(round(t, 3))
    unplanned = [c for c in detected if all(abs(c - t) > tol + 1e-6 for t in list(planned) + list(soft))]
    return {"planned": len(planned) + len(soft), "hard": len(planned), "soft": len(soft), "matched": len(matched), "max_err_frames": max((abs(e) for e in errs), default=0.0),
            "missing": missing, "unplanned": unplanned}


# ---------------------------------------------------------------- audio
def loudness(path):
    r = subprocess.run(["ffmpeg", "-nostats", "-i", str(path), "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    log = r.stderr.decode(errors="replace"); summary = log[log.rfind("Summary:"):] if "Summary:" in log else ""
    i_m = re.search(r"I:\s+(-?[\d.]+|-inf)\s+LUFS", summary); p_m = re.search(r"Peak:\s+(-?[\d.]+|-inf)\s+dBFS", summary)
    return {"lufs": float(i_m.group(1)) if i_m else None, "true_peak": float(p_m.group(1)) if p_m else None}


def load_mono(path, sr=48000):
    raw = run_bytes(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "2", "-ar", str(sr), "-"])
    return np.frombuffer(raw, np.float32).reshape(-1, 2).mean(1).astype(np.float64)


def music_under_voice(film, D):
    """median over 400 ms windows while the narrator speaks of (voice dB - music dB); the same window rule as tools/mix.py"""
    sv, sm = Path(film) / "out/stem_voice.wav", Path(film) / "out/stem_music.wav"
    if not (sv.exists() and sm.exists()): return None
    SR = 48000; v = load_mono(sv); m = load_mono(sm); n = min(len(v), len(m)); v, m = v[:n], m[:n]
    wm = np.zeros(n, bool)
    for w in D.get("WD", []): wm[max(0, int(w[1] * SR)):max(0, min(n, int(w[2] * SR)))] = True
    for r in D.get("REALS", []): wm[max(0, int(r["at"] * SR)):max(0, min(n, int((r["at"] + r["dur"]) * SR)))] = False
    if not wm.any() or np.abs(v[wm]).max() < 1e-6: return {"windows": 0}
    W, H = int(0.4 * SR), int(0.2 * SR); idx = np.arange(0, max(1, n - W), H)
    def wdb(x): c = np.concatenate([[0.0], np.cumsum(x * x)]); return 10 * np.log10(np.maximum(c[idx + W] - c[idx], 0.0) / W + 1e-20)
    cw = np.concatenate([[0], np.cumsum(wm.astype(np.int64))]); vl = 10 * np.log10(np.mean(v[wm] ** 2) + 1e-12)
    vdb, mdb = wdb(v), wdb(m); sel = ((cw[idx + W] - cw[idx]) >= 0.5 * W) & (vdb > vl - 15) & (mdb > -90)
    if not sel.any(): return {"windows": 0}
    gap = vdb[sel] - mdb[sel]
    return {"windows": int(sel.sum()), "median_db": round(float(np.median(gap)), 2), "p10_db": round(float(np.percentile(gap, 10)), 2), "min_db": round(float(gap.min()), 2)}


# ---------------------------------------------------------------- sheets
def grab(path, t, width, tmp, name):
    out = Path(tmp) / f"{name}.png"
    run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(t, 0):.3f}", "-i", str(path), "-frames:v", "1", "-vf", f"scale={width}:-2", str(out)])
    return Image.open(out).convert("RGB") if out.exists() else None


def font(size):
    try: return ImageFont.load_default(size=size)
    except TypeError: return ImageFont.load_default()


def sheet(path, items, width, cols, dest, tmp):
    """items = [(time, label)]"""
    tiles = []
    for i, (t, label) in enumerate(items):
        im = grab(path, t, width, tmp, f"{Path(dest).stem}_{i:04d}")
        if im is None: continue
        lab = ImageDraw.Draw(im); f = font(max(11, width // 24))
        lab.rectangle([0, 0, im.width, int(getattr(f, "size", 12)) + 6], fill=(0, 0, 0)); lab.text((4, 3), label, fill=(255, 255, 255), font=f); tiles.append(im)
    if not tiles: return None
    tw, th = tiles[0].size; rows = math.ceil(len(tiles) / cols)
    canvas = Image.new("RGB", (cols * tw + (cols - 1) * 4, rows * th + (rows - 1) * 4), (40, 40, 40))
    for i, im in enumerate(tiles): canvas.paste(im, ((i % cols) * (tw + 4), (i // cols) * (th + 4)))
    canvas.save(dest, quality=82); return str(dest)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film"); ap.add_argument("--video"); ap.add_argument("--out")
    ap.add_argument("--freeze", type=float, default=1.0); ap.add_argument("--freeze-eps", type=float, default=0.25)
    args = ap.parse_args()
    film = Path(args.film).resolve(); name = film.name
    D = json.loads((film / "data.json").read_text(encoding="utf-8"))
    video = Path(args.video) if args.video else next((p for p in (film / "out" / f"{name}.mp4", film / "out" / "video.mp4") if p.exists()), None)
    if video is None or not video.exists(): sys.exit(f"no video (looked for out/{name}.mp4, out/video.mp4); run tools/render.sh / master.sh")
    out = Path(args.out) if args.out else film / "qa"; out.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import config as CFG; tmp_root = CFG.TMP
    info = probe(video); fps, dur = info["fps"], info["dur"]
    shots = D.get("SHOTS", []); trans = D.get("TRANS", []); pf = 1.0 / fps
    win = [(float(t["a"]) - 2 * pf, float(t["b"]) + 2 * pf) for t in trans]
    flashes = [(float(x) - 3 * pf, float(x) + 0.3 + pf) for x in D.get("FLASH", [])]   # a stamp flash is followed by a 0.3 s jolt of the card (kit: jolt)
    ignore = lambda t: any(a <= t <= b for a, b in win + flashes)
    st = frame_stats(video, info); pic = analyse_picture(st, fps, ignore, args.freeze, args.freeze_eps)
    planned = [float(c) for c in D.get("CUTS", [])]
    soft = [t for t in planned if any(float(x["a"]) - 2 * pf <= t <= float(x["b"]) + 2 * pf for x in trans)]
    hard = [t for t in planned if t not in soft]
    # designed picture changes inside shots (element landings and beats) are not "unplanned"
    designed = sorted({float(b) for x in D.get("SHOTS", []) for b in list(x.get("beats", [])) + list(x.get("plan", {}).get("land", []))})
    cutcmp = compare_cuts(pic["cuts"], hard, soft, fps) if planned else None
    if cutcmp: cutcmp["unplanned"] = [c for c in cutcmp["unplanned"] if all(abs(c - b) > 3.0 / fps for b in designed) and not ignore(c)]
    aud = loudness(video) if info["audio"] else None
    muv = music_under_voice(film, D)

    with tempfile.TemporaryDirectory(dir=tmp_root) as tmp:
        step = max(1, math.ceil(dur / 60)); phone_sheet = sheet(video, [(float(t) + 0.5, f"{t + 0.5:.1f}s") for t in range(0, int(dur), step)][:60] or [(0.0, "0s")], 360, 6, out / "phone_sheet.jpg", tmp)
        items = [(min(float(s["start"]) + min(0.4, max(0.0, (float(s["end"]) - float(s["start"])) / 2)), dur - pf), f"{s['id']} {s.get('dev', '')} {float(s['start']):.1f}s") for s in shots]
        contact = sheet(video, items or [(0.0, "0s")], 320, 5, out / "contact.jpg", tmp)

    checks = []
    def add(level, check, detail): checks.append({"level": level, "check": check, "detail": detail})
    f0 = pic["frame0"]
    if f0["contrast"] < 6 or f0["mean"] < 8: add("FAIL", "frame 0", f"flat or black (mean {f0['mean']}, contrast {f0['contrast']}): thumbnails and muted autoplay show this")
    else: add("PASS", "frame 0", f"mean {f0['mean']}, contrast {f0['contrast']}")
    if cutcmp:
        # a cut between two board shots shares the same dark ground and may not register as a hard cut: that is a WARN, not a FAIL
        bb = lambda t: any(abs(x["start"] - t) < 0.05 for x in D.get("SHOTS", []) if x.get("kind") != "picture") and any(abs(x["end"] - t) < 0.05 for x in D.get("SHOTS", []) if x.get("kind") != "picture")
        hardmiss = [t for t in cutcmp["missing"] if not bb(t)]; ok = not hardmiss
        add("PASS" if ok and not cutcmp["missing"] else "WARN" if ok else "FAIL", "cuts vs plan", f"{cutcmp['matched']}/{cutcmp['hard']} hard cuts matched within 2 frames (max error {cutcmp['max_err_frames']} f), {cutcmp['soft']} planned soft; missing {cutcmp['missing']}" + (" (between two text layouts on the same ground)" if ok and cutcmp['missing'] else ""))
        add("WARN" if cutcmp["unplanned"] else "PASS", "unplanned cuts", f"{cutcmp['unplanned']}" if cutcmp["unplanned"] else "none (cuts inside real footage are expected: check they are intended)")
    else: add("INFO", "detected cuts", f"{pic['cuts']}")
    add("FAIL" if pic["flashes"] else "PASS", "single-frame flashes", (f"at {pic['flashes']}" if pic["flashes"] else "none") + (f" (ignored inside transitions and designed flashes: {pic['flashes_ignored']})" if pic["flashes_ignored"] else ""))
    add("WARN" if pic["pops"] else "PASS", "pops", f"small spikes at {pic['pops']}" if pic["pops"] else "none")
    boards = [(float(s["start"]), float(s["end"]), s["id"]) for s in shots if s.get("kind") != "picture"]
    if not pic["frozen"]: add("PASS", "frozen stretches", "none over 1.0 s")
    for fr in pic["frozen"]:
        bad = [(sid, round(min(b, fr["to"]) - max(a, fr["from"]), 2)) for a, b, sid in boards if min(b, fr["to"]) - max(a, fr["from"]) > 2.0]
        if bad: add("FAIL", "frozen board", f"{fr['from']}-{fr['to']} s ({fr['secs']} s): text shot held > 2.0 s frozen: {bad}")
        else: add("WARN", "frozen stretch", f"{fr['from']}-{fr['to']} s ({fr['secs']} s): " + ("final hold" if fr["to_end"] else "designed hold or dead air?"))
    if aud is None: add("INFO", "audio", "no audio stream")
    else:
        if aud["lufs"] is not None: add("PASS" if -15.0 <= aud["lufs"] <= -13.0 else "FAIL", "loudness", f"{aud['lufs']} LUFS (PASS -15..-13)")
        if aud["true_peak"] is not None: add("PASS" if aud["true_peak"] <= -1.0 else "FAIL", "true peak", f"{aud['true_peak']} dBTP (<= -1.0)")
    mw_ = film / "out/mix_windows.json"; mst = json.loads(mw_.read_text(encoding="utf-8")).get("music", {}) if mw_.exists() else {}
    if mst.get("pause_gap_median") is None: add("INFO", "music level", "no pause measure in out/mix_windows.json (run tools/mix.py; a film with no narration has none)")
    else:
        vv = " (virtual narrator: the voice is silent)" if mst.get("virtual_voice") else ""
        add("PASS" if 12.0 <= mst["pause_gap_median"] <= 14.0 else "FAIL", "music level", f"pauses: median {mst['pause_gap_median']} dB under the speech level (PASS 12..14, target 13){vv}")
        add("INFO", "music while speaking", f"median {mst.get('speech_gap_median')} dB under, min {mst.get('speech_gap_min')} dB (ducked 6 dB){vv}")
    k4 = max(1, int(round(4 * fps))); fr4 = st["frames"][::k4]; dk = [float((f < 28).mean()) > 0.6 for f in fr4]; dsh = 100.0 * sum(dk) / max(1, len(dk))
    add("WARN" if dsh > 10 else "PASS", "dark share", f"{dsh:.0f}% of {len(dk)} frames (one per 4 s) are more than 60% under luma 28 (WARN over 10%; aim for a few %)")

    report = {"file": str(video), "info": info, "picture": pic, "cuts_vs_plan": cutcmp, "audio": aud, "music_under_voice": muv, "sheets": {"phone": phone_sheet, "contact": contact}, "checks": checks}
    (out / "report.json").write_text(json.dumps(report, indent=2, default=float), encoding="utf-8")
    lines = [f"# QA: {video.name}", "", f"{info['w']}x{info['h']} @ {fps:.3f} fps, {dur:.2f} s, audio: {info['audio']}", "", "| level | check | detail |", "|---|---|---|"]
    lines += [f"| {c['level']} | {c['check']} | {c['detail']} |" for c in checks]
    lines += ["", f"Sheets: {phone_sheet}, {contact}", "Look at both: numbers catch broken, not bad."]
    (out / "report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    sys.exit(1 if any(c["level"] == "FAIL" for c in checks) else 0)


if __name__ == "__main__":
    main()
