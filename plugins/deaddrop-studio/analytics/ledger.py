"""The film ledger: one row per public video, the numbers to judge films by, and a history of view counts over time.

Run:  python ledger.py [--since YYYY-MM-DD]     (reads the APIs once; read-only scopes)
Writes, in your output folder:
  history.jsonl   one line per run: time + views/likes/comments per video (Data API, live)
  ledger.md       the table: launch speed at 24 h / 72 h / 7 d (from history), likes per 1,000 views and, where YouTube
                  Analytics has caught up (2-3 days late), average % viewed, the share kept at 10% of the video,
                  subscribers per 1,000 views and the share of views from the subscription feed.
Run it after every upload and then daily (a scheduled task); the speed columns fill in as history builds up.
"""
import argparse, json, os, sys, time, datetime as dt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--since', help='start date of the Analytics columns (default: config "since", else one year back)')
    args = ap.parse_args()
    start, end = args.since or yt.since(), time.strftime('%Y-%m-%d')
    OUT = yt.out_dir(); HIST = os.path.join(OUT, 'history.jsonl')
    now = dt.datetime.now(dt.timezone.utc)
    vs = [v for v in yt.videos() if v['status']['privacyStatus'] == 'public']
    snap = {'t': now.isoformat(timespec='minutes'), 'v': {v['id']: {k: int(v['statistics'].get(k, 0)) for k in ('viewCount', 'likeCount', 'commentCount')} for v in vs}}
    with open(HIST, 'a', encoding='utf-8') as f: f.write(json.dumps(snap) + '\n')
    hist = [json.loads(l) for l in open(HIST, encoding='utf-8') if l.strip()]

    hist.sort(key=lambda h: h['t'])

    def views_at(hist, vid, pub, hours):
        """Views measured near pub+hours (within 15% or 3 h); None when no real measurement is that close."""
        target = pub + dt.timedelta(hours=hours); pts = [(dt.datetime.fromisoformat(h['t']), h['v'][vid]['viewCount']) for h in hist if vid in h['v']]
        tol = dt.timedelta(hours=max(3, hours * 0.15))
        near = [(abs(t - target), v) for t, v in pts if abs(t - target) <= tol]
        return min(near)[1] if near else None

    def an(vid, start, end):
        try:
            life = yt.report(start, end, 'views,averageViewPercentage,subscribersGained', filters=f'video=={vid}')
            r = (life.get('rows') or [[0, 0, 0]])[0]
            ret = yt.report(start, end, 'audienceWatchRatio', dimensions='elapsedVideoTimeRatio', filters=f'video=={vid}')
            k10 = next((x[1] for x in (ret.get('rows') or []) if abs(x[0] - 0.1) < 0.006), None)
            tr = yt.report(start, end, 'views', dimensions='insightTrafficSourceType', filters=f'video=={vid}')
            tot = sum(x[1] for x in tr.get('rows') or []) or 1; home = sum(x[1] for x in tr.get('rows') or [] if x[0] == 'SUBSCRIBER') / tot
            return {'an_views': r[0], 'avg_pct': r[1], 'subs': r[2], 'keep10': k10, 'home': home}
        except Exception as e:
            return {'err': str(e)[:80]}

    rows = []
    for v in sorted(vs, key=lambda v: v['snippet']['publishedAt']):
        vid = v['id']; pub = dt.datetime.fromisoformat(v['snippet']['publishedAt'].replace('Z', '+00:00')); s = snap['v'][vid]
        a = an(vid, start, end); age = (now - pub).total_seconds() / 3600
        rows.append({'title': v['snippet']['title'], 'pub': pub.strftime('%m-%d %H:%M'), 'age_h': round(age), 'views': s['viewCount'],
                     'h24': views_at(hist, vid, pub, 24), 'h72': views_at(hist, vid, pub, 72), 'd7': views_at(hist, vid, pub, 168),
                     'likes_k': round(1000 * s['likeCount'] / max(1, s['viewCount']), 1), 'comments': s['commentCount'], **a})

    f = lambda x, fmt='{:,}': '-' if x is None else fmt.format(x)
    lines = [f'# Film ledger ({now:%Y-%m-%d %H:%M} UTC)', '',
             'Speed columns come from history.jsonl (empty until history covers that age). Analytics columns lag 2-3 days.', '',
             '| Published | Film | Age h | Views | at 24 h | at 72 h | at 7 d | Likes/1K | Avg % viewed | Kept at 10% | Subs/1K views | Subscription feed |',
             '|---|---|---|---|---|---|---|---|---|---|---|---|']
    for r in rows:
        an_v = r.get('an_views') or 0
        subk = f"{1000 * r['subs'] / an_v:.1f}" if an_v and r.get('subs') is not None else '-'
        lines.append(f"| {r['pub']} | {r['title'][:46]} | {r['age_h']} | {r['views']:,} | {f(r['h24'])} | {f(r['h72'])} | {f(r['d7'])} | {r['likes_k']} | "
                     f"{f(r.get('avg_pct') or None, '{:.0f}%')} | {f(r.get('keep10'), '{:.0%}')} | {subk} | {f(r.get('home') if an_v else None, '{:.0%}')} |")
    open(os.path.join(OUT, 'ledger.md'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
