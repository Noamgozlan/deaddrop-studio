"""Rival channels: subscribers, total views, uploads, and their most-viewed long videos (over 3 minutes).
Which channels: the arguments, else config "rivals". Each entry may be
  a channel ID (UC... 24 characters), a handle (@name), or a channel title as it appears in <out>/related.json (run rel.py).
  python rivals.py ["@handle" "UCxxxxxxxxxxxxxxxxxxxxxx" "Channel Title" ...] [--pages 4]
Writes <out>/rivals.json. Public data only (Data API); about 1 + pages + videos/50 quota units per channel."""
import argparse, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt

sec = lambda d: sum(int(x or 0) * m for x, m in zip(re.match(r'P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d).groups(), (3600, 60, 1)))


def resolve(entry, related):
    if re.fullmatch(r'UC[A-Za-z0-9_-]{22}', entry): return entry
    if entry.startswith('@'):
        items = yt.get(f'{yt.DATA}/channels', {'part': 'id', 'forHandle': entry}).get('items', [])
        return items[0]['id'] if items else None
    for r in related:
        if r['channel'] == entry:
            return r.get('channelId') or yt.get(f'{yt.DATA}/videos', {'part': 'snippet', 'id': r['id']})['items'][0]['snippet']['channelId']
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('channels', nargs='*')
    ap.add_argument('--pages', type=int, default=4, help='pages of 50 uploads to read per channel (default 4)')
    a = ap.parse_args()
    names = a.channels or yt.config().get('rivals') or []
    if not names: sys.exit('no channels: pass them as arguments or list them in config "rivals"')
    OUT = yt.out_dir(); rp = os.path.join(OUT, 'related.json')
    related = json.load(open(rp, encoding='utf-8')) if os.path.exists(rp) else []
    out = {}
    for name in names:
        cid = resolve(name, related)
        if not cid: print('not found:', name, '(use a channel ID or @handle, or run rel.py for titles)'); continue
        ch = yt.get(f'{yt.DATA}/channels', {'part': 'statistics,contentDetails,snippet', 'id': cid})['items'][0]
        up = ch['contentDetails']['relatedPlaylists']['uploads']; vids, tok = [], None
        for _ in range(a.pages):
            p = {'part': 'contentDetails', 'playlistId': up, 'maxResults': 50}
            if tok: p['pageToken'] = tok
            r = yt.get(f'{yt.DATA}/playlistItems', p); vids += [i['contentDetails']['videoId'] for i in r.get('items', [])]; tok = r.get('nextPageToken')
            if not tok: break
        items = []
        for i in range(0, len(vids), 50):
            items += yt.get(f'{yt.DATA}/videos', {'part': 'snippet,statistics,contentDetails', 'id': ','.join(vids[i:i + 50])}).get('items', [])
        rows = [{'title': it['snippet']['title'], 'views': int(it['statistics'].get('viewCount', 0)), 'likes': int(it['statistics'].get('likeCount', 0)), 'comments': int(it['statistics'].get('commentCount', 0)), 'published': it['snippet']['publishedAt'][:10], 'sec': sec(it['contentDetails']['duration'])} for it in items]
        longs = [r for r in rows if r['sec'] > 180]
        st = ch['statistics']; title = ch['snippet']['title']
        out[title] = {'id': cid, 'subs': st.get('subscriberCount'), 'views': st.get('viewCount'), 'videos': st.get('videoCount'), 'created': ch['snippet']['publishedAt'][:10], 'rows': rows}
        med = sorted(r['views'] for r in longs)[len(longs) // 2] if longs else 0
        print(f"\n### {title} | subs {st.get('subscriberCount')} | total views {st.get('viewCount')} | {len(rows)} uploads ({len(longs)} long) | since {ch['snippet']['publishedAt'][:10]} | median long {med}")
        for r in sorted(longs, key=lambda r: -r['views'])[:15]:
            print(f"  {r['views']:>8} {r['published']} {r['sec'] // 60:>2}m {r['title'][:90]}")
    json.dump(out, open(os.path.join(OUT, 'rivals.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
