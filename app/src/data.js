// Fixed content and helpers for the test case. Names are a fictional persona, not participants.
export const TENANT = "Sam";
export const LANDLORD = "Henk";
export const LANDLORD_FULL = "Henk Bakker";
export const ADDRESS = "Kastanjelaan 12 · Apt 14";
export const CASE_ID = "0142";

export const GREETING = "Hi Sam, I'm Prop Agent, the maintenance assistant for your building. I'm an AI, not a person. Your landlord, Henk Bakker, can see this chat.\n\nWhat's wrong? Tap one, or tell me in your own words.";
export const GREETING_WHY = "I say up front that I'm an AI so you know you're not chatting with a person, and that Henk can read along, so you know who sees what you write.";
// What the AI sees as its own first message (no names).
export const GREETING_RAW = JSON.stringify({ message: "Hi, I'm Prop Agent, the maintenance assistant for this building. I'm an AI, not a person. The landlord can see this chat. What's wrong?", stage: "ask", urgent: false, diagnosis: null });
export const THINK_NOTE = "A summary of the AI's reasoning, written by the model itself. It can be incomplete or wrong, so Henk still decides.";

export const VARIANTS = {
  person: { n: 1, name: "Option 1 · Person", title: "Person assistant", desc: "Chat with an assistant shown as a person", face: "🧑" },
  text: { n: 2, name: "Option 2 · Text only", title: "Text only", desc: "Plain text messages, no picture", face: null },
  human: { n: 3, name: "Option 3 · Talking person (3D)", title: "Talking person", desc: "Talk with an animated 3D person", face: "🧑" }
};

export const STARTERS = ["Water leak", "No heating", "Electricity", "Something else"];

export const PAST_ISSUES = [
  { id: "doorbell", t: "Doorbell not working", sub: "Fixed 12 Oct · Henk paid", pill: ["Pending", "warn"] },
  { id: "tap", t: "Dripping kitchen tap", sub: "Fixed 3 Sep · you fixed it yourself", pill: ["Fixed", "done"] }
];

// Repair steps. kase.stage = how many steps are done.
export const STEPS = ["Reported", "Diagnosed", "Henk's approval", "Contractor booked", "Paid", "Fixed?", "Closed"];

export const pad = (n) => String(n).padStart(2, "0");
export const fmtTime = (d) => { d = new Date(d); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
export const fmtDay = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const shortDay = (d) => new Date(d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
export const sureWords = (c) => (c >= 85 ? "Quite sure" : c >= 70 ? "Fairly sure, not certain" : c >= 50 ? "Not sure yet" : "Unsure");
export const uid = () => Math.random().toString(36).slice(2, 10);

export const PARTS = [["morning", "Morning", "8:00–12:00"], ["afternoon", "Afternoon", "12:00–17:00"], ["evening", "Evening", "17:00–20:00"]];
export const DAYS = (function () {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const out = [];
  while (out.length < 3) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) out.push({ date: new Date(d), key: d.toISOString().slice(0, 10) });
  }
  return out;
})();
export function slotLabel(id) {
  if (!id) return "";
  const [key, part] = id.split("|");
  const d = DAYS.find((x) => x.key === key), p = PARTS.find((x) => x[0] === part);
  return (d ? fmtDay(d.date) : key) + ", " + (p ? p[2] : part);
}
export const slotOrder = (id) => id.split("|")[0] + PARTS.findIndex((x) => x[0] === id.split("|")[1]);

export const PAYS = {
  landlord: { who: "Your landlord", short: "Henk pays", henk: "I pay" },
  tenant: { who: "You", short: "tenant pays (small repair)", henk: "Tenant pays" },
  unclear: { who: "Unsure · Henk decides", short: "to be decided", henk: "Unsure" }
};

export function newCase(participant) {
  return {
    id: CASE_ID,
    participant: participant || "P01",
    startedAt: Date.now(),
    msgs: [{ id: "m0", role: "agent", text: GREETING, why: GREETING_WHY, raw: GREETING_RAW }],
    reportedAt: null,
    diag: null,
    sentToHenkAt: null,
    urgent: false,
    slots: [],
    letIn: false,
    notes: "",
    contact: "phone",
    shared: false,
    cancelled: false,
    stage: 0,
    decision: null,          // { payer, note, decidedAt, openedAt, by: "henk" | "facilitator" }
    henkOpenedAt: null,
    delay: false,
    notFixed: false,
    contest: null,           // { at, reason }
    personRequestedAt: null
  };
}
