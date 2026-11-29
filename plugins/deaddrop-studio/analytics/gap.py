"""Gap check before choosing a topic: what already ranks for each search phrase (views, date, length, channel).
  python gap.py "phrase one" "phrase two" ...
Uses search.list, which costs 100 quota units per phrase (the default daily quota is 10,000). Language, region and
length filters come from config "gap" ({"relevanceLanguage": "en", "regionCode": "US", "videoDuration": "medium"}) or flags."""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    g = yt.config().get('gap', {}) if '--help' not in sys.argv and '-h' not in sys.argv else {}
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('phrases', nargs='+')
    ap.add_argument('--lang', default=g.get('relevanceLanguage'), help='relevanceLanguage, e.g. en, he')
    ap.add_argument('--region', default=g.get('regionCode'), help='regionCode, e.g. US, IL')
    ap.add_argument('--duration', default=g.get('videoDuration', 'medium'), choices=['any', 'short', 'medium', 'long'])
    ap.add_argument('--n', type=int, default=10)
    a = ap.parse_args()
    for q in a.phrases:
        p = {'part': 'snippet', 'q': q, 'type': 'video', 'maxResults': a.n, 'order': 'relevance', 'videoDuration': a.duration}
        if a.lang: p['relevanceLanguage'] = a.lang
        if a.region: p['regionCode'] = a.region
        r = yt.get(f'{yt.DATA}/search', p)
        ids = [i['id']['videoId'] for i in r.get('items', [])]
        items = yt.get(f'{yt.DATA}/videos', {'part': 'snippet,statistics,contentDetails', 'id': ','.join(ids)}).get('items', []) if ids else []
        print(f'\n## {q}')
        for it in sorted(items, key=lambda x: -int(x['statistics'].get('viewCount', 0))):
            print(f"  {int(it['statistics'].get('viewCount', 0)):>8} {it['snippet']['publishedAt'][:10]} {it['contentDetails']['duration']:>9} {it['snippet']['channelTitle'][:18]:18} | {it['snippet']['title'][:80]}")


if __name__ == '__main__':
    main()
