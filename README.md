# Prop Agent prototype

Clickable prototype of a tenant repair assistant ("Prop Agent") for the Data Systems Project, University of Amsterdam.

Prop Agent is the maintenance desk of a property company with no staff: the AI takes the report, diagnoses it, suggests who pays under Dutch tenancy law and arranges the repair. The owner, Henk Bakker, approves and decides; the tenant (Sam, Kastanjelaan 12, Apt 14) can always ask to talk to him. The look follows the "Maintenance agent – tenant screens" design: an "You're talking to an AI / Talk to a person" strip, tap-to-answer chips, a diagnosis card ("What I based this on", "Rule I applied", "Who usually pays"), a time grid and a case timeline.

## Screens
- **Start**: choose one of three versions of the assistant (person icon, text only, talking 3D person)
- **S1 Chat**: problem-type chips, photo button, emergency line, tap-to-answer replies
- **S2 Diagnosis**: most likely problem, how sure, what it's based on, the rule applied, who usually pays (Henk decides), Makes sense / I don't agree / Talk to a person, explanation rating (1–5), and a box to ask about the diagnosis
- **S3 Availability**: tick morning/afternoon/evening on the next three working days, "they can let themselves in", notes, contact method
- **S4 Status**: case timeline, change or cancel the visit, "Is it working again?", next steps, contest who pays

A **Test controls** panel lets the facilitator connect the AI, set the explanation level, jump between screens, advance the repair status by hand (Wizard-of-Oz), show a "nothing has happened for 2 days" delay warning, start a new session and copy a timestamped session log.

## AI answers
The agent picks its AI in this order:
1. **Anthropic API (Claude)**: paste an API key under *Test controls → Anthropic AI* and press **Connect**. Choose the model (Sonnet 5.5, Opus 5.5 or Haiku 5.5) and the thinking effort. Claude sees the photos (scaled down in the browser) and streams a summary of its thinking. The key is stored in this browser's localStorage only and sent only to `api.anthropic.com`. Use a key with a spending limit, and don't publish a page with a key in it.
2. **Claude-hosted**: when the page runs as a Claude artifact, it uses Claude on the viewer's account (no thought summaries there).
3. **Scripted answers**: without either, the agent follows the burst-pipe script, including a scripted explanation and thought process, so the XAI screens still work.

## Explainable AI (XAI)
Every answer from the AI comes with an explanation written for the tenant:
- **Why I said this**: a one-line reason under each agent message (why it asks for a photo, why it's ready to diagnose).
- **Thinking, live**: while Claude works, a summary of its thinking streams into the "Thinking…" bubble.
- **How I reached this** (S2 Diagnosis): confidence and why, step-by-step reasoning, evidence for and against with weights and sources (photo, description, tenancy rule, general knowledge), what was ruled out, what would change the answer, and what the AI can't know.
- **Show the AI's thought process**: the model's own thinking summary, labelled as possibly incomplete or wrong.

The facilitator sets the level under *Explanations (XAI)*: **Off** (control condition), **Simple** (reasons and steps) or **Full** (everything). It works with all four versions (cat, person, text only, 3D talking person). The session log records the level, which explanations the participant opened, the AI's thinking summary and the explanation rating, which now sits below the explanation.

## Credits
- 3D talking head: [TalkingHead](https://github.com/met4citizen/TalkingHead) by Mika Suominen (MIT licence)
- 3D model: made with MPFB/MakeHuman (CC0), from the TalkingHead examples
- 3D rendering: [three.js](https://threejs.org) (MIT licence)
- Voices: the browser's built-in speech synthesis
