// Scripted answers for when no AI key is set (or the facilitator switches to "Scripted").
// Follows the broken-boiler case from the design: two questions, then a diagnosis.
const ASK_PHOTO = {
  thinking: "The tenant reports a problem, but I can't see anything yet. For heating, the boiler's display code and the pressure gauge tell me most of what I need. Nothing so far points to danger (no gas smell, no water near electrics), so this isn't urgent.\n\nBest next step: ask for a photo of the display and the pressure gauge.",
  reply: {
    message: "Can you send a photo of the boiler's display and its pressure gauge?",
    quickReplies: ["I'll add a photo", "I can't get to it"],
    whyThis: "The code on the display and the pressure usually tell me what's wrong, so a photo saves you a lot of questions.",
    stage: "ask", urgent: false, diagnosis: null
  }
};
const ASK_RESET = {
  thinking: "In the photo the pressure gauge reads about 1.5 bar, which is normal, so low pressure isn't the cause. The display shows E28. On most combi boilers that means the burner didn't light: no flame was detected.\n\nA single reset sometimes clears it. If it comes back right away, it's a fault for a technician. Asking about the reset first avoids a needless visit.",
  reply: {
    message: "Thanks. The pressure looks fine (1.5 bar) and the display shows code E28. Have you tried pressing the reset button once?",
    quickReplies: ["Yes, it still shows E28", "No, show me how", "I'd rather not touch it"],
    whyThis: "A single reset fixes this code sometimes. If it doesn't, I know it needs a technician.",
    stage: "ask", urgent: false, diagnosis: null
  }
};
const DIAGNOSIS = {
  thinking: "The display shows E28 after a reset, and the pressure is normal at 1.5 bar. The tenant says the flat has been cold since this morning. Together that points to the boiler not lighting: it tries, detects no flame, and switches itself off.\n\nAlternatives: low water pressure would show a different code and the gauge would read under 1 bar, so that's ruled out. An interrupted gas supply is possible but less likely, because the gas stove would usually be off too.\n\nWho pays: a boiler that doesn't light is a defect in the home, not a small everyday repair. That's rule \"defect\" (Art. 7:204 and 7:206 BW), so the landlord pays. Henk decides.\n\nConfidence: fairly high, about 80%, because the code and the reset result agree. I can't see inside the boiler, so I leave room for the gas supply.",
  reply: {
    message: "Here's my best guess. Resetting and topping up are small repairs, but this one is a fault, so Henk usually pays. Tell me when you're available and I'll arrange it.",
    whyThis: "The code stayed after a reset and the pressure is fine, so I have enough to give a diagnosis.",
    stage: "diagnosis", urgent: false,
    diagnosis: {
      problem: "The boiler isn't lighting, so it switches itself off (code E28).",
      confidence: 80,
      evidence: "Code E28 on the display after a reset, normal pressure of 1.5 bar, and the flat cold since this morning.",
      alternatives: ["the gas supply is interrupted"],
      responsibility: "landlord", ruleId: "defect",
      responsibilityReason: "Restarting and topping up are tenant's small repairs, but a boiler that won't light is a fault. Fixing it is the landlord's job.",
      quickTip: "Keep the boiler cupboard clear so the technician can get to it, and use an extra blanket tonight.",
      explanation: {
        steps: [
          { title: "What you told me", detail: "The flat has been cold since this morning." },
          { title: "What your photo shows", detail: "Code E28 on the display and normal pressure (1.5 bar)." },
          { title: "What the reset showed", detail: "The code came back, so it's not a one-off hiccup." },
          { title: "Who pays", detail: "A boiler that won't light is a defect, so it's most likely Henk (Art. 7:204 and 7:206 BW)." }
        ],
        factors: [
          { label: "Code E28 on the display", direction: "for", weight: 3, source: "photo" },
          { label: "Code came back after a reset", direction: "for", weight: 2, source: "description" },
          { label: "Pressure is normal (1.5 bar)", direction: "for", weight: 2, source: "photo" },
          { label: "I can't check the gas supply", direction: "against", weight: 1, source: "knowledge" }
        ],
        ruledOut: [
          { option: "Low water pressure", why: "the gauge reads 1.5 bar, which is normal." },
          { option: "A one-off error", why: "the code came back after the reset." }
        ],
        wouldChange: [
          "If your gas stove doesn't work either, the gas supply is more likely, and that's for the energy company.",
          "If the pressure drops under 1 bar, topping it up might be enough, which is a small repair you'd do yourself."
        ],
        confidenceReason: "Fairly sure, because the code and the reset result agree. Not certain, because I can't see inside the boiler.",
        limits: "I only see your photo and answers. A technician has to check it, and Henk decides who pays."
      }
    }
  }
};

export function scriptedTurn(msgs) {
  const n = msgs.filter((m) => m.role === "user").length;
  const photos = msgs.some((m) => m.role === "user" && (m.photos || []).length);
  if (n <= 1 && !photos) return ASK_PHOTO;
  if (n <= 2) return ASK_RESET;
  return DIAGNOSIS;
}
