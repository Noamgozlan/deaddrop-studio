"""Prints a readable summary of <out>/deep.json (run deep.py first); no API calls.
  python sum.py"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    D = json.load(open(os.path.join(yt.out_dir(), 'deep.json'), encoding='utf-8'))
    V = sorted(D['videos'].items(), key=lambda kv: kv[1]['published'])
    print('CHANNEL', D['channel'])
    print('\n== per video (Data API now | Analytics lifetime, lags ~2 days)')
    for vid, v in V:
        l = v.get('life', {}); m = v['sec'] // 60
        print(f"{v['published'][:16]} {m}:{v['sec']%60:02d} now {v['now']['viewCount']:>6} likes {v['now']['likeCount']:>4} cmts {v['now']['commentCount']:>3} | an views {l.get('views','-'):>6} minW {l.get('estimatedMinutesWatched','-'):>6} avgDur {l.get('averageViewDuration','-'):>4}s avg% {l.get('averageViewPercentage','-')} subs+{l.get('subscribersGained','-')}-{l.get('subscribersLost','-')} shares {l.get('shares','-')} | {v['title'][:60]}")
    print('\n== daily views per video')
    for vid, v in V:
        rows = (v.get('daily') or {}).get('rows') or []
        print(v['title'][:30], ' '.join(f"{r[0][5:]}:{r[1]}({r[3]:.0f}%)" for r in rows))
    print('\n== traffic per video')
    for vid, v in V:
        rows = (v.get('traffic') or {}).get('rows') or []; tot = sum(r[1] for r in rows) or 1
        print(v['title'][:30], ' | '.join(f"{r[0]} {r[1]/tot:.0%} ({r[3]}s)" for r in rows[:6]))
    print('\n== suggested-by (videos that sent viewers)')
    for vid, v in V:
        rows = (v.get('suggested_by') or {}).get('rows') or []
        if rows: print(v['title'][:30], rows[:12])
    print('\n== search terms')
    for vid, v in V:
        rows = (v.get('search_terms') or {}).get('rows') or []
        if rows: print(v['title'][:30], rows[:10])
    print('\n== retention (watch ratio at % of video; seconds)')
    for vid, v in V:
        rows = (v.get('retention') or {}).get('rows') or []
        if not rows: print(v['title'][:30], 'no data', (v.get('retention') or {}).get('error','')[:80]); continue
        s = v['sec']; pick = [0,1,2,3,5,7,10,15,20,30,40,50,60,70,80,90,99]
        by = {round(r[0]*100): r for r in rows}
        out = []
        for p in pick:
            r = min(rows, key=lambda r: abs(r[0]*100-p)); out.append(f"{p}%/{int(r[0]*s)}s:{r[1]:.2f}")
        rel = sum(r[2] for r in rows)/len(rows)
        print(v['title'][:30], ' '.join(out), f'| relPerf {rel:.2f}')
    print('\n== subscribed status per video')
    for vid, v in V: print(v['title'][:30], (v.get('subscribed') or {}).get('rows'))
    print('\n== device per video')
    for vid, v in V: print(v['title'][:30], (v.get('device') or {}).get('rows'))
    for k in ('traffic','subscribed','device','os','playback','age_gender','country','sharing'):
        print('\n==', k, D[k].get('rows') if isinstance(D[k], dict) else D[k], D[k].get('error','') if isinstance(D[k], dict) else '')
    print('\n== channel daily'); print(D['daily'].get('rows'))


if __name__ == '__main__':
    main()
