"""Partner Programme check: views and watch time over the last 365 days, by content type, traffic source and video,
and daily totals for the last 40 days. YouTube counts eligibility (public watch hours, Shorts views) its own way, so
treat this as an estimate and read the official numbers in YouTube Studio.
  python ypp.py"""
import argparse, datetime, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter).parse_args()
    end = datetime.date.today(); s, e = str(end - datetime.timedelta(days=365)), str(end)

    def r(m, d=None, f=None, sort=None, n=None):
        try: return yt.report(s, e, m, d, f, sort, n)
        except Exception as x: return {'error': str(x)[:300]}
    tot = r('views,estimatedMinutesWatched').get('rows')
    print('TOTAL 365d [views, minutes]', tot, '-> hours', round(tot[0][1] / 60) if tot else '-')
    print('BY CREATOR CONTENT TYPE', r('views,estimatedMinutesWatched', 'creatorContentType').get('rows'))
    print('BY TRAFFIC', r('views,estimatedMinutesWatched', 'insightTrafficSourceType', sort='-estimatedMinutesWatched').get('rows'))
    pub = {v['id']: v for v in yt.videos()}
    print('BY VIDEO (top 25)')
    for row in (r('views,estimatedMinutesWatched', 'video', sort='-estimatedMinutesWatched', n=25).get('rows') or []):
        v = pub.get(row[0])
        print('  ', row, (v['status']['privacyStatus'] + ' | ' + v['snippet']['title'][:50]) if v else 'not in the uploads list (deleted?)')
    d = yt.report(str(end - datetime.timedelta(days=40)), e, 'views,estimatedMinutesWatched', 'day')
    print('DAILY [day, views, hours]', [(x[0][5:], x[1], round(x[2] / 60)) for x in d.get('rows', [])])


if __name__ == '__main__':
    main()
