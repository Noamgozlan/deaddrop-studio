# analytics: your channel's numbers, read only

These are small Python scripts (standard library only) that read your own YouTube channel's data through Google's official APIs:
- what each video earned;
- where viewers came from;
- where they left;
- what already ranks for a topic;
- what similar channels publish.

Use them to pick topics and to change one measured thing per film.

**Safety:**
- Nothing here can upload, edit or delete anything on your channel.
- Everything you configure (OAuth files, config, output) lives in a folder you choose outside this repository. The scripts refuse a secrets or output folder inside the plugin.

| Script | What it does | API calls |
|---|---|---|
| `yt.py auth` | One-time Google consent; saves a refresh token. | OAuth only |
| `yt.py check [--no-job]` | Prints the channel, its videos and the last 28 days, to prove the connection works. **It also creates the Reporting API "reach" job if it is missing, unless you pass `--no-job`.** See below. | Data, Analytics, Reporting |
| `deep.py [--since]` | Saves everything to `deep.json`. Per video: totals, daily views, traffic sources, "suggested by", search terms, retention curve, subscribed or not, device. Channel-wide: audience age and gender, country, device, OS, playback location, sharing. Plus impressions and CTR from the reach job's CSVs. | Data, Analytics, Reporting |
| `sum.py` | A readable summary of `deep.json`. | none |
| `drops.py` | The steepest retention drops in the first minutes of each film listed in config `films`, with the narration line at that moment, read from your `timeline.json`. | none (reads `deep.json`) |
| `ledger.py [--since]` | One row per video: views at 24 h, 72 h and 7 days (from its own history file), likes per 1,000 views, average % viewed, share kept at 10%, subscribers per 1,000 views, and share from the subscription feed. Run it daily. | Data, Analytics |
| `look.py [--since]` | A quick look: per-video totals, traffic sources, and retention at every 10%. | Data, Analytics |
| `comments.py` | Every comment and reply on your public videos, saved to `comments.json`. | Data |
| `rel.py` | The videos that send viewers to yours, and their channels, saved to `related.json`. | Data (reads `deep.json`) |
| `rivals.py [channels...]` | For each rival channel: subscribers, uploads, and their most-viewed long videos. Rivals come from the arguments or config `rivals`, given as channel IDs, `@handles`, or titles from `related.json`. | Data |
| `gap.py "phrase" ...` | Before choosing a topic, shows what already ranks for each search phrase. **Costs 100 quota units per phrase.** | Data (search) |
| `ypp.py` | 365-day views and watch time by content type, traffic source and video, plus daily totals. It is an estimate; YouTube Studio is the authority on Partner Programme eligibility. | Analytics, Data |

Every script answers `--help` without touching the network or your secrets.

## Google Cloud setup (once, about 10 minutes)

1. **Create a project.** Go to https://console.cloud.google.com/ and create a project (any name).
2. **Enable three APIs.** Under *APIs & Services → Library*, enable:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
   - **YouTube Reporting API**
3. **Set up the consent screen.** Under *APIs & Services → OAuth consent screen* (in newer consoles, *Google Auth Platform*):
   - Choose user type **External**, then fill in the app name and your email.
   - Add these **scopes**, all of them read only:
     - `https://www.googleapis.com/auth/youtube.readonly`
     - `https://www.googleapis.com/auth/yt-analytics.readonly`
     - `https://www.googleapis.com/auth/yt-analytics-monetary.readonly` (revenue metrics; drop it from `SCOPES` in `yt.py` if you do not want it)
   - Leave the app in **Testing**, and under **Test users** add the Google account that owns or manages the channel.
4. **Create the client.** Under *Credentials → Create credentials → OAuth client ID*, choose application type **Desktop app**. Download the JSON.
5. **Save the client file outside this repository**, as `client.json` in your secrets folder. The default is `~/.deaddrop-studio/youtube/client.json`. You can choose another folder with `YT_SECRETS_DIR`, or with `secrets_dir` in the config.
6. **Copy the config.** Copy `config.example.json` to `~/.deaddrop-studio/youtube/config.json`, or put it elsewhere and set `YT_CONFIG`. Fill in your own rivals, films and dates.
7. **Connect.** Run `python yt.py auth`. A browser opens. Choose the channel's account and accept. The token is saved as `token.json` next to `client.json`.
8. **Check.** Run `python yt.py check`.

### Common errors

**`403 access_denied` / "app has not completed the Google verification process"**
- The account you signed in with is not a test user. Add it under *OAuth consent screen → Test users*, while the app stays in Testing, and run `auth` again.
- A brand-account channel needs the account that manages it. Pick the channel's identity on the consent page.

**Token refresh fails after about a week.** Google's documentation says:
- an app with user type External and publishing status **Testing** gets refresh tokens that **expire in 7 days**;
- the exception is an app that asks only for name, email and profile, which is not the case here.

So a daily `ledger.py` will stop once a week until you run `python yt.py auth` again, and the script tells you so. Publishing the app (moving it out of Testing) removes that limit, but Google may then require verification for these scopes.

**Other errors:**
- `403 ... has not been used in project ... or it is disabled`: one of the three APIs is not enabled.
- `quotaExceeded`: the Data API's default quota is 10,000 units a day. `gap.py` costs 100 per phrase, and most other calls cost 1.

## About the reach job: one thing is written on Google's side

Impressions and click-through rate are not in the Analytics API. They come only as daily bulk CSVs from a **YouTube Reporting API job** (report type `channel_reach_basic_a1`).

`python yt.py check` creates that job if it does not exist, and so does `ensure_reach_job()` in `yt.py`. `deep.py` only reads the job's files.

What creating the job means:
- **Allowed by read-only scopes.** Google's reference for `jobs.create` lists the Reporting API scopes `yt-analytics.readonly` and `yt-analytics-monetary.readonly`. A read-only scope can create the job.
- **It writes no channel data.** The job does not touch your videos, settings or channel.
- **It persists.** It stays on your account and makes YouTube generate a report every day until the job is deleted (Reporting API `jobs.delete`).
- **It starts slowly.** The first files appear about a day later.

Run `python yt.py check --no-job` if you do not want the job. Without it, `deep.py` simply has no reach data.

## Output and privacy

- **Where output goes:** every file goes to your output folder: `YT_OUT_DIR`, else `out_dir` in the config, else `<secrets folder>/out`.
- **What it holds:** your channel's private analytics, and in `comments.json` other people's comments.
- **Keep it private.** Do not commit it or paste it into public places.
- **Secret files:** `client.json` contains your OAuth client secret, and `token.json` grants read access to your channel's data. Keep both private, and revoke access at https://myaccount.google.com/permissions if they leak.

## Daily ledger

Schedule `python ledger.py` once a day in the folder with the scripts:
- Windows: Task Scheduler;
- macOS and Linux: cron or launchd.

Set the same environment variables the task needs (`YT_CONFIG` or the default config path). On Windows, also set `PYTHONUTF8=1` if your titles are not ASCII. Expect the weekly re-auth described above while the app is in Testing.

## What was verified when this was packaged

**Run:**
- Every script compiles and answers `--help`, with the secrets folder pointed at an empty scratch folder.
- `yt.py check` with no token stops with "run python yt.py auth first" before any network call.
- A secrets folder inside the plugin is refused.

**Not run against YouTube, on purpose.** None of these were run against a real channel during packaging:
- `auth`;
- `check`;
- any data script.

The API logic was taken from working code used in production and reorganised. The changes:
- configuration, paths and arguments were moved out of the code;
- the one-off history seed was dropped;
- the ledger's "home feed" column is now labelled for what it measures (`SUBSCRIBER` traffic, the subscription feed).
