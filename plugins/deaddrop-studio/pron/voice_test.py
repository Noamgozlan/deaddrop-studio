# A small paid voicing test: one text, one model, with timestamps, under a hard credit ceiling.
#   python voice_test.py <test dir> <name> <model_id> <text file>
# Writes <dir>/<name>.mp3 and <dir>/<name>.json (character alignment), and appends to <dir>/ledger.json the balance
# read before and after the call. Refuses when the cost estimate (characters x the model's multiplier) would pass the
# ceiling in <dir>/ledger.json ("ceiling"). The key is never printed or logged. THIS SPENDS ELEVENLABS CREDITS.
# Settings (environment): ELEVENLABS_VOICE_ID (required: your own voice), and the key as ELEVENLABS_API_KEY or a file named in
# ELEVENLABS_API_KEY_FILE (keep it outside the repository).
import sys, os, json, base64, urllib.request
sys.stdout.reconfigure(encoding='utf-8')
VOICE = os.environ.get('ELEVENLABS_VOICE_ID', '')
SETTINGS = dict(stability=0.5, similarity_boost=0.8, style=0.2, use_speaker_boost=True, speed=1.0)

def call(path, body=None):
    key = os.environ.get('ELEVENLABS_API_KEY') or (open(os.environ['ELEVENLABS_API_KEY_FILE'], encoding='utf-8').read().strip() if os.environ.get('ELEVENLABS_API_KEY_FILE') else '')
    if not key: raise SystemExit('set ELEVENLABS_API_KEY or ELEVENLABS_API_KEY_FILE')
    r = urllib.request.Request('https://api.elevenlabs.io' + path, data=None if body is None else json.dumps(body).encode(),
                               headers={'xi-api-key': key, 'Content-Type': 'application/json'}, method='GET' if body is None else 'POST')
    return json.load(urllib.request.urlopen(r, timeout=300))

def balance():
    s = call('/v1/user/subscription'); return s['character_limit'] - s['character_count']

def mult(model):
    for m in call('/v1/models'):
        if m['model_id'] == model: return m.get('model_rates', {}).get('character_cost_multiplier', 1.0)
    raise SystemExit(f'unknown model {model}')

def main():
    if len(sys.argv) < 5 or sys.argv[1] in ('-h', '--help'): raise SystemExit(__doc__ or 'usage: python voice_test.py <test dir> <name> <model_id> <text file>')
    if not VOICE: raise SystemExit('set ELEVENLABS_VOICE_ID')
    d, name, model, tf = sys.argv[1:5]; text = open(tf, encoding='utf-8').read().strip()
    L = f'{d}/ledger.json'; led = json.load(open(L, encoding='utf-8')) if os.path.exists(L) else dict(ceiling=1200, calls=[])
    if os.path.exists(f'{d}/{name}.mp3'): raise SystemExit(f'{name}.mp3 exists: a take is never overwritten')
    spent = sum(c['used'] for c in led['calls']); est = round(len(text) * mult(model))
    print(f'{name}: {len(text)} characters on {model}, estimate {est}; spent so far {spent} of {led["ceiling"]}')
    if spent + est > led['ceiling']: raise SystemExit('refused: over the ceiling')
    b0 = balance()
    body = dict(text=text, model_id=model, language_code='he', voice_settings=SETTINGS)
    res = call(f'/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128', body)
    open(f'{d}/{name}.mp3', 'wb').write(base64.b64decode(res['audio_base64']))
    json.dump(res['alignment'], open(f'{d}/{name}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    b1 = balance(); used = max(b0 - b1, est)   # the balance can lag behind the call: count at least the estimate
    led['calls'].append(dict(name=name, model=model, chars=len(text), estimate=est, before=b0, after=b1, balance_drop=b0 - b1, used=used))
    json.dump(led, open(L, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'balance {b0} -> {b1}: used {used}; task total {spent + used}')

if __name__ == '__main__': main()
