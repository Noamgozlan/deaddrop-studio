"""Read-only: every top-level comment (and its replies) on the channel's public videos -> <out>/comments.json, and a count.
Comments are other people's words: keep the file private."""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import yt


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    out = []
    for v in yt.videos():
        if v['status']['privacyStatus'] != 'public': continue
        tok = None
        while True:
            p = {'part': 'snippet,replies', 'videoId': v['id'], 'maxResults': 100, 'textFormat': 'plainText', 'order': 'relevance'}
            if tok: p['pageToken'] = tok
            try: r = yt.get(f'{yt.DATA}/commentThreads', p)
            except Exception as e: print('ERR', v['id'], str(e)[:120]); break
            for it in r.get('items', []):
                s = it['snippet']['topLevelComment']['snippet']
                out.append({'video': v['snippet']['title'][:40], 'likes': s.get('likeCount', 0), 'text': s['textDisplay'], 'replies': [x['snippet']['textDisplay'] for x in it.get('replies', {}).get('comments', [])]})
            tok = r.get('nextPageToken')
            if not tok: break
    p = os.path.join(yt.out_dir(), 'comments.json')
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(out), 'comments ->', p)


if __name__ == '__main__':
    main()
