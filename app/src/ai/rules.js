// The fixed list of "who pays" rules. The AI must pick one of these ids; code checks it.
// If the AI picks none, or its payer doesn't match the rule, the app shows "Unsure, Henk decides".
// TEAM: check these summaries against the law and your sources before the study.
export const LAW_URL = "https://wetten.overheid.nl/BWBR0005290/";

export const RULES = [
  {
    id: "defect",
    title: "The landlord fixes defects",
    law: "Art. 7:204 and 7:206 BW",
    pays: "landlord",
    text: "Something that stops the home working as it should, like heating, the boiler, pipes, the roof, wiring or a front door that won't lock, is a defect. The landlord has to fix it."
  },
  {
    id: "wear",
    title: "Wear and old age are the landlord's",
    law: "Art. 7:206 BW",
    pays: "landlord",
    text: "Parts that broke from age or normal use are the landlord's to repair, unless it is a small everyday repair."
  },
  {
    id: "shared",
    title: "Shared parts of the building",
    law: "Art. 7:217 lid 2 BW",
    pays: "landlord",
    text: "Shared stairs, the entrance, lifts, the main doorbell panel and the roof are the landlord's job, even for small repairs."
  },
  {
    id: "minor",
    title: "Small everyday repairs are the tenant's",
    law: "Art. 7:217 BW · Besluit kleine herstellingen",
    pays: "tenant",
    text: "Small, cheap repairs that need no special skill, like topping up boiler pressure, a tap washer, a light bulb or a doorbell battery, are for the tenant."
  },
  {
    id: "damage",
    title: "Damage the tenant caused",
    law: "Art. 7:218 BW",
    pays: "tenant",
    text: "Damage caused by the tenant, their guests or pets, beyond normal wear, is paid by the tenant."
  }
];

export const ruleById = (id) => RULES.find((r) => r.id === id) || null;

export function rulesForPrompt() {
  return RULES.map((r) => `- "${r.id}": ${r.title} (${r.law}). ${r.text} Payer: ${r.pays}.`).join("\n");
}
