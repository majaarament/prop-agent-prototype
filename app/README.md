# Prop Agent (React + Vite)

Test prototype of an AI maintenance assistant for a property company with no staff. Data Systems Project, University of Amsterdam. The older single-file version is `../index.html`.

## Run it
You need Node.js 20.19 or newer.

```bash
cd app
npm install
cp .env.example .env      # then paste your Anthropic API key into .env
npm run dev
```

Open the address it prints (usually http://localhost:5173).
- **Tenant phone + test controls:** `/`
- **Henk's screen:** `/#/landlord`. Open it in another tab, or on a phone on the same Wi-Fi using the "Network" address that `npm run dev` prints.

Without a key the app plays the scripted broken-boiler case. You can also switch to "Scripted" in the test controls at any time.

## The API key
The key goes in `app/.env` only. The small server inside Vite (`server/api.js`) adds it when it forwards requests to Claude, so it never reaches the browser or the phone. `.env` is in `.gitignore`: never commit it. Set a spending limit in the Claude Console.

## On a phone
On a phone (or any screen narrower than 640 px) the app opens full screen, like an installed app, with no test controls. Participants can use "Add to Home Screen" for an app icon.

Give each participant a link from the test controls ("Link for the participant's phone"), e.g.
`https://your-app.vercel.app/?code=litlit&p=P03&v=text&xai=simple`
- `code` = study code, `p` = participant pseudonym, `v` = version (`person`, `text`, `human`; leave out to let them choose), `xai` = `off`, `simple` or `full`.
- `?app` forces the phone view on a laptop; `?controls` shows the test controls on a phone.

Answers are saved automatically: on the server (`app/logs/` locally, Upstash Redis online) and in the participant's browser. **Download all results** in the test controls gives one JSON file with every participant's events, including snapshots of the case after the diagnosis, after Henk's decision and when they leave the app.

## Put it online (Vercel)
`npm run dev` runs a small server for the AI. On Vercel the same routes are the files in `api/` (Vercel Functions), so nothing extra to install.

1. In Vercel, import the GitHub repo and set **Root Directory** to `app` (Framework: Vite).
2. **Settings → Environment Variables**, add:
   - `ANTHROPIC_API_KEY`: your key. `.env` is never uploaded, so Vercel needs it here.
   - `STUDY_CODE`: `litlit` (or any word). Without it, anyone who finds the address can use your API credits. Participants enter it once, or open a link with `?code=litlit`.
3. **Redeploy** (Deployments → ⋯ → Redeploy). Environment variables only apply to new deployments.
4. To let Henk's screen sync with the tenant's phone online, add a database: **Storage → Upstash for Redis → Connect** to this project, then redeploy. It sets the `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables, which the app picks up by itself. The study log is then also saved there (lists `propagent:log:<participant>`). Without Redis, each screen works on its own and the log goes to Vercel's function logs; use **Download** in the test controls after each session.

Check: `https://your-app.vercel.app/api/health` should show `"ai":true`, and `"shared":true` once Redis is connected.

## Test the AI
```bash
npm run eval:urgency   # keyword safety check only, free
npm run eval           # fixed scenarios through Claude, 3 runs each
npm run eval -- --runs 5 --model claude-opus-5-5
```
Edit the scenarios at the top of `scripts/eval.mjs` (your three test faults plus tricky cases). Run it after every prompt or rule change.

## Study log
Every tap, AI answer and decision is written to `app/logs/<participant>.jsonl`. Henk's screen logs when he opened the card and when he decided. The test controls show arrived → opened → decided times, and can copy or download the log.

## Good to know
- The shared case lives in the dev server's memory: restarting `npm run dev` clears it. That's fine for test sessions; use "New session" between participants.
- For hosting online later you'd move `server/api.js` to a serverless function (e.g. Vercel, EU region) and the shared case to a database (e.g. Supabase, EU region).
- See `CLAUDE.md` for the project rules and `docs/SPEC.md` for screens, data and the AI's answer format.

## Credits
- 3D talking head: [TalkingHead](https://github.com/met4citizen/TalkingHead) by Mika Suominen (MIT licence)
- 3D model: made with MPFB/MakeHuman (CC0), from the TalkingHead examples
- 3D rendering: [three.js](https://threejs.org) (MIT licence)
- Voices: the browser's built-in speech synthesis
