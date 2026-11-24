# Prop Agent prototype

Clickable prototype of a tenant repair assistant ("Prop Agent") for the Data Systems Project, University of Amsterdam.

A tenant reports a fault, the agent diagnoses it and suggests who is likely responsible under Dutch tenancy law, the landlord decides, and the tenant books a time and follows the repair status.

## Screens
- **Start**: choose one of four versions of the assistant (cat, person icon, text only, talking 3D person)
- **S1 Chat**: describe the problem and add photos
- **S2 Diagnosis**: problem, confidence, evidence, who pays, explanation rating (1–5)
- **S3 Availability**: fastest slots, calendar, notes, contact method
- **S4 Status**: appointment and repair progress

A **Test controls** panel lets the facilitator jump between screens, advance the repair status by hand (Wizard-of-Oz), start a new session and copy a timestamped session log.

## AI answers
This GitHub version uses **scripted answers** (the burst-pipe case). Live AI answers only run in the version hosted on Claude.

## Credits
- 3D talking head: [TalkingHead](https://github.com/met4citizen/TalkingHead) by Mika Suominen (MIT licence)
- 3D model: made with MPFB/MakeHuman (CC0), from the TalkingHead examples
- 3D rendering: [three.js](https://threejs.org) (MIT licence)
- Voices: the browser's built-in speech synthesis
