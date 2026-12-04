# Prop Agent: notes for Claude Code

Read this first in every session. Add new decisions at the bottom so later sessions keep them.

## What this is
A **test prototype** for a usability study (UvA Data Systems Project): about 5 tenants and 3 landlords. Not a real product.
Prop Agent is the maintenance desk of a property company with no staff. The AI takes the tenant's report, diagnoses it, suggests who usually pays under Dutch tenancy law, and arranges the repair. The landlord (Henk) approves and decides. The tenant can always contest or talk to a person.

## Success criteria
<!-- TEAM: replace with your three criteria, word for word from the project plan. -->
1. TODO, e.g. tenants understand and trust the diagnosis (explanation rating, contests)
2. TODO, e.g. the landlord decides within one minute of opening the card (logged: arrived → opened → decided)
3. TODO

## Real vs faked
- **Real:** tenant screens, Henk's approval screen, the AI diagnosis (Claude), the keyword safety check, the status timeline updating by itself, the study log.
- **Faked (Wizard-of-Oz from the test controls):** contractor booking, payment, accounts and login, the "person" behind "Talk to a person" (a team member replies as Henk), the multi-agent backend.

## Rules
- Prototype for a ~10-person study: no login beyond a participant code (P01…), no payments, no app store.
- The Anthropic key lives only in `app/.env` and is used only by `server/api.js`. Never put it in client code or commit it.
- Keep the AI's job narrow; plain code does what must never fail:
  - Urgency: `src/ai/urgency.js` runs **before** the AI. The AI may add urgency, never remove it.
  - Who pays: the AI must pick a rule id from `src/ai/rules.js`. If it can't, or its payer doesn't match the rule, the app shows "Unsure, Henk decides".
- Privacy: pseudonymous participant ids only; the persona names (Sam, Henk) are fictional and the AI gets no names. Don't type real phone numbers or emails in tests. Host in the EU if it goes online. Delete `app/logs/` on the schedule the consent form promises. Check UvA rules on sending participant data to an outside AI provider.
- After any change to the prompt or rules, run `npm run eval` (fixed scenarios, several runs each).
- Commit to git after each working piece.
- Keep the look of the "Maintenance agent – tenant screens" design (teal, cards, `src/styles.css`). Keep the three assistant versions (person, text only, 3D talking person).
- Keep the explainable-AI parts and the Off / Simple / Full explanation setting: it's a study condition.

## Map
- `server/api.js`: Vite middleware. `/api/ai` (Claude proxy, streams), `/api/case` (shared case), `/api/log` (writes `logs/<participant>.jsonl`), `/api/health`.
- `src/ai/`: `prompt.js` (system prompt, answer checks, stream reader), `rules.js`, `urgency.js`, `scripted.js` (offline boiler script), `client.js` (browser calls).
- `src/shared.js`: shared case synced through the server (polls every 1.5 s), facilitator settings.
- `src/components/`: `Tenant.jsx` (chat logic, layout), `Home`, `Chat`, `Diagnosis` (+ explanation card), `Availability`, `Status`, `Panel` (test controls), `Landlord` (Henk's screen, `#/landlord`).
- `docs/SPEC.md`: screens, data and the AI's answer format.

## Decisions log
- 2026-12-04: Rebuilt the single-file prototype in React + Vite. Server proxy for the key (Vite middleware, no separate backend). Shared state in server memory, no database yet.
- 2026-12-04: The AI's words appear only in the chat (no duplicate speech bubbles); the 3D person only adds a voice.
- 2026-12-04: Removed the cat version: dragging it around felt awkward. Don't bring it back.
- 2026-12-04: Against automation bias (Bond et al.), Henk's card shows how sure the AI is and the alternatives next to the buttons; below 80% confidence or with no rule, both payer options get equal weight. Henk's screen has a "What I did" report (SitRep pattern, Amershi G18) with expandable reasons.
- 2026-12-04: Dictation (speech to text) via the browser's SpeechRecognition (`src/dictation.js`, `Composer.jsx`). Words go into the box for the tenant to check before sending; the button is hidden where unsupported. Chrome/Edge send audio to Google/Microsoft: mention this in the consent form, or ask participants to type in sessions where that's not allowed.
- 2026-12-04: Hosting on Vercel: `api/*.js` are Vercel Functions that share `server/core.js` with the local Vite server. Key and `STUDY_CODE` come from Vercel's environment variables; the shared case and log use Upstash Redis when connected (functions don't share memory). The study code protects the API key's credits on a public URL.
- 2026-12-04: Phones (≤640 px or ?app) get the full-screen app only, no test controls; links carry ?code, ?p, ?v, ?xai (`src/params.js`). Every event is saved to the server and to the browser; `/api/results` + "Download all results" export one JSON. Study code: litlit (set STUDY_CODE in .env and in Vercel).
