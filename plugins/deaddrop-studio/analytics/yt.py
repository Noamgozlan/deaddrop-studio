"""
Your channel's own numbers, read only: YouTube Data API v3, YouTube Analytics API and YouTube Reporting API,
through an OAuth "Desktop app" client you create in your own Google Cloud project (see README.md).

  python yt.py auth             once: opens Google's consent page, keeps the refresh token
  python yt.py check            the channel, its videos and the last 28 days, to see it works;
                                also creates the Reporting API job for impressions/CTR if it does not exist (--no-job: skip)

Scopes: youtube.readonly, yt-analytics.readonly, yt-analytics-monetary.readonly. Nothing here can upload, edit or delete
anything on the channel. One thing is written on Google's side: `check` (and `ensure_reach_job`) creates a YouTube
Reporting API job, which the read-only analytics scope allows; it makes YouTube generate a daily CSV for you.

Where things live (never inside this repository):
  config     $YT_CONFIG, else ~/.deaddrop-studio/youtube/config.json   (copy config.example.json there)
  secrets    $YT_SECRETS_DIR, else config "secrets_dir", else ~/.deaddrop-studio/youtube  -> client.json, token.json
  output     $YT_OUT_DIR, else config "out_dir", else <secrets dir>/out
Standard library only. Importing this module does nothing on the network and reads no secrets.
"""
import argparse, base64, hashlib, http.server, json, os, secrets, sys, threading, time, urllib.error, urllib.parse, urllib.request, webbrowser

HERE = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.join(os.path.expanduser('~'), '.deaddrop-studio', 'youtube')
SCOPES = [
    'https://www.googleapis.com/auth/youtube.readonly',
    'https://www.googleapis.com/auth/yt-analytics.readonly',
    'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
]
DATA = 'https://www.googleapis.com/youtube/v3'
ANALYTICS = 'https://youtubeanalytics.googleapis.com/v2/reports'
REPORTING = 'https://youtubereporting.googleapis.com/v1'
REACH_REPORT = 'channel_reach_basic_a1'

_cfg = None


def config():
    """The user's config (config.example.json shape); {} when there is none."""
    global _cfg
    if _cfg is None:
        p = os.environ.get('YT_CONFIG') or os.path.join(HOME, 'config.json')
        _cfg = json.load(open(os.path.expanduser(p), encoding='utf-8')) if os.path.exists(os.path.expanduser(p)) else {}
    return _cfg


def _inside_repo(p):
    root = os.path.abspath(os.path.join(HERE, '..'))
    p = os.path.abspath(p)
    return p == root or p.startswith(root + os.sep)


def secrets_dir():
    d = os.path.expanduser(os.environ.get('YT_SECRETS_DIR') or config().get('secrets_dir') or HOME)
    if _inside_repo(d):
        sys.exit(f'refusing to keep OAuth secrets inside the plugin folder ({d}); choose a folder outside it (YT_SECRETS_DIR)')
    return d


def out_dir():
    d = os.path.expanduser(os.environ.get('YT_OUT_DIR') or config().get('out_dir') or os.path.join(secrets_dir(), 'out'))
    if _inside_repo(d):
        sys.exit(f'refusing to write channel data inside the plugin folder ({d}); choose a folder outside it (YT_OUT_DIR)')
    os.makedirs(d, exist_ok=True)
    return d


def since(default_days=365):
    """Start date for lifetime-style reports: config "since", else default_days ago."""
    return config().get('since') or time.strftime('%Y-%m-%d', time.localtime(time.time() - default_days * 86400))


def _client_path(): return os.path.join(secrets_dir(), 'client.json')
def _token_path(): return os.path.join(secrets_dir(), 'token.json')


def client():
    p = _client_path()
    if not os.path.exists(p):
        sys.exit(f'no OAuth client at {p}: download the Desktop client JSON from Google Cloud and save it there (README.md)')
    c = json.load(open(p, encoding='utf-8'))
    return c.get('installed') or c.get('web')


def post(url, data):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode(), method='POST')
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def _save_token(tok):
    p = _token_path(); os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f: json.dump(tok, f)
    try: os.chmod(p, 0o600)
    except OSError: pass


def auth():
    """Desktop OAuth with PKCE and a loopback redirect on 127.0.0.1 (a random free port)."""
    c = client()
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b'=').decode()
    state = secrets.token_urlsafe(16)
    got = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            if 'code' in q or 'error' in q:
                got.update({k: v[0] for k, v in q.items()})
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            ok = 'code' in got and got.get('state') == state
            msg = 'Connected. You can close this page.' if ok else 'Not connected. Close this page and try again.'
            self.wfile.write(f'<html><body style="font-family:sans-serif;padding:40px;font-size:20px">{msg}</body></html>'.encode())

        def log_message(self, *a):
            pass

    server = http.server.HTTPServer(('127.0.0.1', 0), Handler)
    redirect = f'http://localhost:{server.server_address[1]}'
    url = c['auth_uri'] + '?' + urllib.parse.urlencode({
        'client_id': c['client_id'], 'redirect_uri': redirect, 'response_type': 'code', 'scope': ' '.join(SCOPES),
        'access_type': 'offline', 'prompt': 'consent', 'state': state, 'code_challenge': challenge, 'code_challenge_method': 'S256',
    })
    print('Open this page if a browser did not open:\n' + url, flush=True)
    webbrowser.open(url)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    deadline = time.time() + 900
    while 'code' not in got and 'error' not in got and time.time() < deadline:
        time.sleep(0.5)
    server.shutdown()
    if 'code' not in got or got.get('state') != state:
        sys.exit('FAILED ' + got.get('error', 'timeout'))
    tok = post(c['token_uri'], {
        'code': got['code'], 'client_id': c['client_id'], 'client_secret': c['client_secret'],
        'redirect_uri': redirect, 'grant_type': 'authorization_code', 'code_verifier': verifier,
    })
    if 'refresh_token' not in tok:
        sys.exit('FAILED: Google returned no refresh token')
    tok['expires_at'] = time.time() + tok.get('expires_in', 3600) - 60
    _save_token(tok)
    print('CONNECTED, scopes:', tok.get('scope', ''), flush=True)


def access_token():
    p = _token_path()
    if not os.path.exists(p):
        sys.exit(f'no token at {p}: run  python yt.py auth  first')
    tok = json.load(open(p, encoding='utf-8'))
    if tok.get('expires_at', 0) > time.time():
        return tok['access_token']
    c = client()
    try:
        new = post(c['token_uri'], {'client_id': c['client_id'], 'client_secret': c['client_secret'], 'refresh_token': tok['refresh_token'], 'grant_type': 'refresh_token'})
    except urllib.error.HTTPError as e:
        sys.exit(f'token refresh failed ({e.code}). If your OAuth app is in "Testing", refresh tokens expire after 7 days: run  python yt.py auth  again (README.md)')
    tok.update(new)
    tok['expires_at'] = time.time() + new.get('expires_in', 3600) - 60
    _save_token(tok)
    return tok['access_token']


def get(url, params=None, method='GET', body=None):
    if params:
        url += '?' + urllib.parse.urlencode(params, doseq=True)
    req = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header('Authorization', f'Bearer {access_token()}')
    if body is not None:
        req.add_header('Content-Type', 'application/json')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return json.loads(raw) if raw[:1] in (b'{', b'[') else raw
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'{e.code} {e.read()[:400].decode(errors="replace")}')


def channel():
    return get(f'{DATA}/channels', {'part': 'snippet,statistics,contentDetails', 'mine': 'true'})['items'][0]


def videos():
    uploads = channel()['contentDetails']['relatedPlaylists']['uploads']
    ids, token = [], None
    while True:
        p = {'part': 'contentDetails', 'playlistId': uploads, 'maxResults': 50}
        if token:
            p['pageToken'] = token
        r = get(f'{DATA}/playlistItems', p)
        ids += [i['contentDetails']['videoId'] for i in r.get('items', [])]
        token = r.get('nextPageToken')
        if not token:
            break
    out = []
    for i in range(0, len(ids), 50):
        r = get(f'{DATA}/videos', {'part': 'snippet,statistics,contentDetails,status', 'id': ','.join(ids[i:i + 50])})
        out += r.get('items', [])
    return out


def report(start, end, metrics, dimensions=None, filters=None, sort=None, max_results=None):
    p = {'ids': 'channel==MINE', 'startDate': start, 'endDate': end, 'metrics': metrics}
    if dimensions: p['dimensions'] = dimensions
    if filters: p['filters'] = filters
    if sort: p['sort'] = sort
    if max_results: p['maxResults'] = max_results
    return get(ANALYTICS, p)


def find_reach_job():
    for j in get(f'{REPORTING}/jobs').get('jobs', []):
        if j.get('reportTypeId') == REACH_REPORT:
            return j
    return None


def ensure_reach_job():
    """Impressions and click-through rate come only as daily bulk reports from a Reporting API job. This CREATES that job
    on your account if it is missing (a write on Google's side, allowed by yt-analytics.readonly; it does not change the
    channel). Files appear from the next day on, and YouTube keeps generating them until the job is deleted."""
    j = find_reach_job()
    if j:
        return j, False
    return get(f'{REPORTING}/jobs', method='POST', body={'reportTypeId': REACH_REPORT, 'name': 'reach'}), True


def main():
    ap = argparse.ArgumentParser(description='Read-only YouTube analytics: connect and check.', epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('cmd', choices=['auth', 'check'], nargs='?', default='check')
    ap.add_argument('--no-job', action='store_true', help='check: do not create the Reporting API reach job')
    a = ap.parse_args()
    if a.cmd == 'auth':
        return auth()
    ch = channel()
    print('channel', ch['snippet']['title'], ch['statistics'])
    for v in videos():
        print(v['snippet']['publishedAt'][:10], v['status']['privacyStatus'], v['contentDetails']['duration'], v['statistics'].get('viewCount'), v['snippet']['title'][:70])
    end = time.strftime('%Y-%m-%d')
    start = time.strftime('%Y-%m-%d', time.localtime(time.time() - 28 * 86400))
    r = report(start, end, 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained')
    print('28d', r.get('columnHeaders') and [h['name'] for h in r['columnHeaders']], r.get('rows'))
    if a.no_job:
        j = find_reach_job(); print('reach job', j.get('id') if j else 'none (not created: --no-job)')
    else:
        j, made = ensure_reach_job(); print('reach job', 'CREATED' if made else 'exists', j.get('id'))


if __name__ == '__main__':
    main()
