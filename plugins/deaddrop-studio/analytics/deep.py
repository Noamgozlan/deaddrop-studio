"""Everything the read-only APIs know about the channel -> <out>/deep.json, with a one-line summary.
Per public video: lifetime totals, daily views, traffic sources, which videos suggested it, search terms, the retention
curve, subscribed/not, device. Channel-wide: age and gender, country, device, OS, playback location, sharing, daily totals.
Reach (impressions, CTR) comes from the Reporting API job's daily CSVs, when the job exists (python yt.py check creates it).
  python deep.py [--since YYYY-MM-DD]        (default: config "since", else one year back)
sum.py prints a readable summary of deep.json; drops.py and rel.py read it too."""
import argparse, csv, io, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt
from yt import videos, report, channel, get, REPORTING

iso = lambda d: sum(int(x or 0) * m for x, m in zip(re.match(r'P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d).groups(), (3600, 60, 1)))


def safe(f, *a, **k):
    try: return f(*a, **k)
    except Exception as e: return {'error': str(e)[:300]}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--since', help='start date YYYY-MM-DD')
    a = ap.parse_args()
    START = a.since or yt.since(); END = time.strftime('%Y-%m-%d')
    ch = channel(); vs = [v for v in videos() if v['status']['privacyStatus'] == 'public']
    D = {'channel': ch['statistics'], 'videos': {}}
    for v in vs:
        vid = v['id']; s = v['statistics']
        D['videos'][vid] = {'title': v['snippet']['title'], 'published': v['snippet']['publishedAt'], 'sec': iso(v['contentDetails']['duration']),
                            'now': {k: int(s.get(k, 0)) for k in ('viewCount', 'likeCount', 'commentCount')}, 'tags': v['snippet'].get('tags', [])}

    M = 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,dislikes,shares,comments'
    r = report(START, END, M, dimensions='video', sort='-views', max_results=50)
    hdr = [h['name'] for h in r['columnHeaders']]
    for row in r.get('rows', []):
        if row[0] in D['videos']: D['videos'][row[0]]['life'] = dict(zip(hdr[1:], row[1:]))

    for vid, v in D['videos'].items():
        f = f'video=={vid}'
        v['daily'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewPercentage', dimensions='day', filters=f, sort='day')
        v['traffic'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewDuration', dimensions='insightTrafficSourceType', filters=f, sort='-views')
        v['suggested_by'] = safe(report, START, END, 'views', dimensions='insightTrafficSourceDetail', filters=f + ';insightTrafficSourceType==RELATED_VIDEO', sort='-views', max_results=25)
        v['search_terms'] = safe(report, START, END, 'views', dimensions='insightTrafficSourceDetail', filters=f + ';insightTrafficSourceType==YT_SEARCH', sort='-views', max_results=15)
        v['retention'] = safe(report, START, END, 'audienceWatchRatio,relativeRetentionPerformance', dimensions='elapsedVideoTimeRatio', filters=f)
        v['subscribed'] = safe(report, START, END, 'views,averageViewPercentage', dimensions='subscribedStatus', filters=f)
        v['device'] = safe(report, START, END, 'views,averageViewPercentage', dimensions='deviceType', filters=f, sort='-views')

    D['age_gender'] = safe(report, START, END, 'viewerPercentage', dimensions='ageGroup,gender', sort='gender,ageGroup')
    D['country'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewPercentage', dimensions='country', sort='-views', max_results=12)
    D['device'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewPercentage', dimensions='deviceType', sort='-views')
    D['os'] = safe(report, START, END, 'views', dimensions='operatingSystem', sort='-views', max_results=8)
    D['playback'] = safe(report, START, END, 'views', dimensions='insightPlaybackLocationType', sort='-views')
    D['traffic'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewDuration', dimensions='insightTrafficSourceType', sort='-views')
    D['daily'] = safe(report, START, END, 'views,estimatedMinutesWatched,subscribersGained,subscribersLost', dimensions='day', sort='day')
    D['subscribed'] = safe(report, START, END, 'views,estimatedMinutesWatched,averageViewPercentage', dimensions='subscribedStatus')
    D['sharing'] = safe(report, START, END, 'shares', dimensions='sharingService', sort='-shares', max_results=10)

    # Reach (impressions, CTR): daily bulk CSVs from the Reporting API job.
    reach = {}
    try:
        jobs = get(f'{REPORTING}/jobs').get('jobs', [])
        job = next(j for j in jobs if j.get('reportTypeId') == 'channel_reach_basic_a1')
        reps = get(f"{REPORTING}/jobs/{job['id']}/reports").get('reports', [])
        D['reach_files'] = len(reps)
        for rep in reps:
            raw = get(rep['downloadUrl'])
            text = raw.decode('utf-8') if isinstance(raw, (bytes, bytearray)) else json.dumps(raw)
            for row in csv.DictReader(io.StringIO(text)):
                vid = row.get('video_id');
                if not vid: continue
                a = reach.setdefault(vid, {'impressions': 0, 'clicks': 0, 'days': {}})
                imp = float(row.get('video_thumbnail_impressions') or 0); ctr = float(row.get('video_thumbnail_impressions_ctr') or 0)
                a['impressions'] += imp; a['clicks'] += imp * ctr
                dd = a['days'].setdefault(row['date'], [0, 0]); dd[0] += imp; dd[1] += imp * ctr
    except Exception as e:
        D['reach_error'] = str(e)[:300]
    D['reach'] = reach
    OUT = yt.out_dir()
    json.dump(D, open(os.path.join(OUT, 'deep.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('saved', os.path.join(OUT, 'deep.json'), 'reach files', D.get('reach_files'), D.get('reach_error', ''))


if __name__ == '__main__':
    main()
