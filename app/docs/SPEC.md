# Prop Agent: short spec

## Screens and how they connect
Tenant phone (`/`):
- **Start** (facilitator picks the version: person, text only, 3D talking person) → **S0 Home**
- **S0 Home**: "Report a problem" → S1, emergency "Call now", how it works, your issues (current case → S4)
- **S1 Chat**: problem chips, photo, emergency line, tap-to-answer replies, "Why I said this", live thinking summary → "See my diagnosis" → S2
- **S2 Diagnosis**: most likely, how sure, what it's based on, rule applied, who usually pays (Henk decides), "How I reached this" (XAI), rating 1–5. "Makes sense" → S3, "I don't agree", "Talk to a person", "Ask about this diagnosis" → S1
- **S3 Availability**: next 3 working days × morning/afternoon/evening, "let themselves in", notes, contact → "Share N times" → S4
- **S4 Status**: timeline Reported → Diagnosed → Henk's approval → Contractor booked → Paid → Fixed? → Closed; change/cancel visit; "Is it working again?"; contest who pays
- The header "Talk to a person" works everywhere; the history icon opens S4.

Henk's phone (`/#/landlord`): updates since he last looked, approval card (problem, photos, what the tenant said, rule, AI suggestion, "Why does the AI think this?"), how sure the AI is and the alternatives next to the buttons (equal-weight options below 80% or with no rule), "What I did" report with expandable reasons, note for the tenant, message the tenant, contest and "talk to a person" alerts.

Test controls (next to the tenant phone): participant id, AI live/scripted, model, effort, explanation level, jump to screen, approve as Henk, reply as Henk, override the AI, advance status, delay warning, new session, log (copy / download).

## Data: the case (`src/data.js` → `newCase`)
| field | meaning |
|---|---|
| `participant` | pseudonym, e.g. P01 |
| `msgs[]` | `{id, role: user/agent/henk/safety/note, text, photos[thumbs], raw (AI JSON), why, thinking, replies, diag, urgent, qn}` |
| `reportedAt`, `sentToHenkAt`, `henkOpenedAt` | timestamps (ms) |
| `diag` | the checked AI diagnosis (below) + `at`, `thinking`, `source` (live/scripted), `overridden` |
| `urgent` | safety check or AI flagged it |
| `slots[]`, `letIn`, `notes`, `contact`, `shared`, `cancelled` | availability |
| `decision` | `{payer: landlord/tenant/unclear, note, openedAt, decidedAt, by: henk/facilitator}` |
| `stage` | number of finished steps (0–7) |
| `delay`, `notFixed`, `contest {at, reason}`, `personRequestedAt` | status events |

Study events: `logs/<participant>.jsonl`, one JSON object per line: `{at, s, participant, screen: tenant/landlord, type, detail}`.

## What the AI must return
One JSON object (see `SYSTEM` in `src/ai/prompt.js`):
```
message, quickReplies[], whyThis, stage: ask|diagnosis, urgent,
diagnosis: null | {
  problem, confidence 0–100, evidence, alternatives[],
  responsibility: landlord|tenant|unclear, ruleId: one of rules.js ids | "none",
  responsibilityReason, quickTip,
  explanation: { steps[{title, detail}], factors[{label, direction for|against, weight 1–3, source photo|description|rule|knowledge}],
                 ruledOut[{option, why}], wouldChange[], confidenceReason, limits }
}
```
Checks in code (`normalize`, `checkRule`): numbers clamped, lists capped, unknown rule or a payer that doesn't match the rule → `unclear` ("Unsure, Henk decides"). Urgency = safety check OR AI.
