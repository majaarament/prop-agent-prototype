# Prop Agent

Test prototype of an AI maintenance assistant for a property company with no staff, made for a usability study in the Data Systems Project at the University of Amsterdam.

A tenant reports something broken. Prop Agent, the AI, asks a few questions, looks at the photos and diagnoses the problem. It then suggests who usually pays under Dutch tenancy law and arranges the repair. The landlord (Henk) approves and decides who pays. The tenant can always contest the decision or talk to a person. The persona names (Sam the tenant, Henk the landlord, Kastanjelaan 12) are fictional.

The prototype is built for a small study (about 5 tenants and 3 landlords), not for real use. Contractor booking, payments and accounts are faked. A facilitator plays those parts from a hidden test panel (Wizard-of-Oz).

## What's in this repository

| Folder or file | What it is |
|---|---|
| [`app/`](app) | **The current version**: React + Vite, with a small server for the AI, the tenant's and the landlord's screens, and study logging. Start here. |
| `index.html` | The earlier single-file version (open it in a browser, no install). Kept as a fallback; new features go into `app/`. |
| `avatar-mpfb.glb` | 3D model for the "talking person" version (also copied into `app/public/`). |

## Run the app

You need [Node.js](https://nodejs.org) 20.19 or newer and an Anthropic API key (optional: without one, the app plays a scripted broken-boiler case).

```bash
cd app
npm install
cp .env.example .env      # paste your ANTHROPIC_API_KEY into .env
npm run dev
```

Open the address it prints (usually http://localhost:5173).
- **Tenant's phone + test controls:** `/`
- **Landlord's screen:** `/#/landlord`. Open it in another tab, or on a phone on the same Wi-Fi with the "Network" address that `npm run dev` prints.

The key stays in `app/.env` on the computer running the app. It's only used by the small server inside Vite and never reaches the browser or a phone. `.env` is ignored by git.

**Online (Vercel):** set Root Directory to `app`, add `ANTHROPIC_API_KEY` and a `STUDY_CODE` under Settings → Environment Variables, connect Upstash Redis (Storage) so Henk's screen syncs, and redeploy. Step by step: [`app/README.md`](app/README.md#put-it-online-vercel).

## What it does

**Tenant (phone screens)**
- **Home:** report a problem, emergency line, how it works, past issues.
- **Chat:**
  - problem-type buttons and photos;
  - type or **dictate** (speech to text);
  - answers you can tap;
  - a "Why I said this" under every AI message.
- **Diagnosis:** the most likely problem and how sure the AI is, what it's based on, the rule it applied, and who usually pays ("Henk decides"). You can also say you don't agree or talk to a person.
- **Availability:** tick the morning, afternoon or evening slots that work over the next three working days.
- **Status:** a case timeline that updates by itself when Henk decides, plus an "Is it working again?" check and a button to contest who pays.
- **Three versions of the assistant:** shown as a person, text only, or a talking 3D person.

**Landlord (Henk)**
- An approval card with the photos, what the tenant said, the rule and the AI's suggestion.
- Next to the buttons: how sure the AI is and the other possible causes. Below 80% confidence, both payer options look the same, against automation bias.
- **"What I did"**: the agent's report of each action it took, with the reason behind each one, which Henk can expand. New items are marked.
- Message the tenant, see contests and requests to talk to a person.

**Facilitator (test controls)**
- Participant code, live or scripted AI, model and thinking effort.
- The explanation level: **Off / Simple / Full**, a study condition.
- Approve or reply as Henk, change the AI's diagnosis, move the repair status forward, and show a delay warning.
- A session log you can copy or download.

## Design choices

- **Explainable AI:** every answer comes with an explanation for the tenant:
  - how sure the AI is and why;
  - step-by-step reasoning;
  - evidence for and against;
  - what it ruled out;
  - what would change its answer;
  - what it can't know;
  - a summary of Claude's own thinking.
- **The AI suggests, code checks:**
  - A keyword safety check (gas, sparks, flooding, water near electrics) runs *before* the AI. The AI can add urgency but never remove it.
  - "Who pays" must come from a fixed list of rules (`app/src/ai/rules.js`). If no rule fits, the app says "Unsure, Henk decides".
- **People stay in control:** "Talk to a person" is on every screen. The landlord decides, the tenant can contest, and the facilitator can override.
- **The AI is clearly an AI:** it says so up front, and the landlord's messages are labelled as coming from a person.

## Study data and privacy

- Events are written to `app/logs/<participant>.jsonl` (ignored by git). They include taps, AI answers, explanations opened, ratings, and when Henk opened and decided.
- Use pseudonymous participant codes (P01, P02…) and no real names. The AI never receives names.
- Dictation in Chrome and Edge sends audio to Google or Microsoft. Mention this in the consent form.
- Delete the logs on the schedule your consent form promises.

## Testing the AI

```bash
cd app
npm run eval:urgency   # safety check only, no API calls
npm run eval           # fixed scenarios through Claude, several runs each, to check the answers are consistent
```

## Working on it

- [`app/CLAUDE.md`](app/CLAUDE.md): project rules, what's real and what's faked, and a log of design decisions (read by Claude Code at the start of each session).
- [`app/docs/SPEC.md`](app/docs/SPEC.md): screens, data and the exact format the AI must answer in.

## Credits

- 3D talking head: [TalkingHead](https://github.com/met4citizen/TalkingHead) by Mika Suominen (MIT licence)
- 3D model: made with MPFB/MakeHuman (CC0), from the TalkingHead examples
- 3D rendering: [three.js](https://threejs.org) (MIT licence)
- Voices and dictation: the browser's built-in speech synthesis and speech recognition
- Built with help from Claude (Anthropic); see the project's AI use log.
