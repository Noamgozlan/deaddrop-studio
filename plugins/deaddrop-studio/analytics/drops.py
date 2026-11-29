"""Retention drops: for each film you list in config "films", the steepest drops in the retention curve in the first
N seconds, with what the narration says at that moment. Reads <out>/deep.json (run deep.py first); no API calls.
config: "films": [{"title_prefix": "start of the video title", "timeline": "path/to/film/timeline.json"}]
timeline.json: {"text": "the narration as one string", "at": [start second of each character]} (one time per character).
  python drops.py [--first 200] [--top 4]"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--first', type=float, default=200, help='only the first N seconds (default 200)')
    ap.add_argument('--top', type=int, default=4)
    a = ap.parse_args()
    films = yt.config().get('films') or []
    if not films: sys.exit('no "films" in your config (see config.example.json)')
    D = json.load(open(os.path.join(yt.out_dir(), 'deep.json'), encoding='utf-8'))
    for vid, v in D['videos'].items():
        film = next((f for f in films if v['title'].startswith(f['title_prefix'])), None)
        rows = (v.get('retention') or {}).get('rows') or []
        if not film or not rows: continue
        t = json.load(open(os.path.expanduser(film['timeline']), encoding='utf-8'))
        words, at, sec = t['text'], t['at'], v['sec']
        said = lambda x, y: ''.join(c for c, s in zip(words, at) if x <= s < y)   # the timeline may be offset by a cold open
        print(f"\n### {film['title_prefix']} ({sec // 60}:{sec % 60:02d})  start {rows[0][1]:.2f}")
        drops = []
        for i in range(1, len(rows)):
            s0, s1 = rows[i - 1][0] * sec, rows[i][0] * sec
            if s1 > a.first: break
            drops.append((rows[i - 1][1] - rows[i][1], s0, s1, rows[i - 1][1], rows[i][1]))
        for d, s0, s1, x, y in sorted(drops, reverse=True)[:a.top]:
            print(f"  -{d:.2f} at {s0:.0f}-{s1:.0f}s ({x:.2f}->{y:.2f}) | {said(s0 - 4, s1 + 1)[:160]}")


if __name__ == '__main__':
    main()
