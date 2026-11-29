"""A quick look since a date: per-video totals, traffic sources, and each video's retention at 0%, 10%, ... 100%.
  python look.py [--since YYYY-MM-DD]     (default: 30 days back)"""
import argparse, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--since', default=time.strftime('%Y-%m-%d', time.localtime(time.time() - 30 * 86400)))
    a = ap.parse_args()
    vs = [v for v in yt.videos() if v['status']['privacyStatus'] == 'public']
    end, start = time.strftime('%Y-%m-%d'), a.since
    print('== per video')
    r = yt.report(start, end, 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,comments,shares', dimensions='video', sort='-views', max_results=20)
    names = {v['id']: v['snippet']['title'][:40] for v in vs}
    dur = {v['id']: v['contentDetails']['duration'] for v in vs}
    for row in r.get('rows', []):
        print(names.get(row[0], row[0]), dur.get(row[0]), row[1:])
    print('== traffic sources')
    for row in yt.report(start, end, 'views,averageViewDuration', dimensions='insightTrafficSourceType', sort='-views').get('rows', []): print(row)
    for v in vs:
        try:
            rows = yt.report(start, end, 'audienceWatchRatio,relativeRetentionPerformance', dimensions='elapsedVideoTimeRatio', filters=f"video=={v['id']}").get('rows') or []
            if not rows: print('== retention', names[v['id']], 'no data yet'); continue
            pts = [rows[int(i * (len(rows) - 1) / 10)] for i in range(11)]
            print('== retention', names[v['id']], ' '.join(f"{p[0]:.0%}:{p[1]:.2f}" for p in pts), '| rel', f"{sum(x[2] for x in rows) / len(rows):.2f}")
        except Exception as e:
            print('== retention', names[v['id']], 'error', str(e)[:120])


if __name__ == '__main__':
    main()
