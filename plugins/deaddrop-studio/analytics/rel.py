"""Which videos send viewers to yours ("suggested by"), from <out>/deep.json, with their channels -> <out>/related.json.
Run deep.py first. One videos.list call per 50 videos.
  python rel.py [--n 50]"""
import argparse, collections, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--n', type=int, default=50)
    a = ap.parse_args()
    OUT = yt.out_dir()
    D = json.load(open(os.path.join(OUT, 'deep.json'), encoding='utf-8'))
    cnt = collections.Counter()
    for vid, v in D['videos'].items():
        for r in ((v.get('suggested_by') or {}).get('rows') or []):
            cnt[r[0]] += r[1]
    ids = [i for i, _ in cnt.most_common(a.n)]
    info = {}
    for i in range(0, len(ids), 50):
        for it in yt.get(f'{yt.DATA}/videos', {'part': 'snippet,statistics,contentDetails', 'id': ','.join(ids[i:i + 50])}).get('items', []):
            info[it['id']] = it
    chans, rows = collections.Counter(), []
    for i in ids:
        it = info.get(i)
        if not it: print(cnt[i], i, '(gone)'); continue
        s, st = it['snippet'], it['statistics']
        chans[s['channelTitle']] += cnt[i]
        rows.append({'id': i, 'sent': cnt[i], 'channel': s['channelTitle'], 'channelId': s['channelId'], 'title': s['title'], 'views': int(st.get('viewCount', 0)), 'published': s['publishedAt'][:10], 'dur': it['contentDetails']['duration']})
        print(f"{cnt[i]:>3} | {s['channelTitle'][:22]:22} | {int(st.get('viewCount', 0)):>9} | {s['publishedAt'][:10]} | {it['contentDetails']['duration']:>9} | {s['title'][:80]}")
    print('\nby channel:', chans.most_common(20))
    json.dump(rows, open(os.path.join(OUT, 'related.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
