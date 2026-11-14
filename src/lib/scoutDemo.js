// Scout's answers in demo mode. There is no AI behind the demo, so these are simple rules over the
// same snapshot the real Scout receives. Enough to show what asking Scout feels like.
const names = (list, n = 3) => { const shown = list.slice(0, n).map((c) => c.name); return shown.join(", ") + (list.length > n ? ` and ${list.length - n} more` : ""); };
const find = (text, people) => people.filter((c) => { const first = c.name.split(" ")[0].toLowerCase(); return text.includes(c.name.toLowerCase()) || new RegExp(`\\b${first}\\b`).test(text); });
const when = (e) => { const [y, m, d] = e.date.split("-").map(Number); const [h, min] = (e.time || "").split(":").map(Number);
  const day = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  return e.time ? `${day} at ${((h + 11) % 12) + 1}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : day; };
const PAGES = ["overview", "replies", "pipeline", "contacts", "firms", "calendar", "analytics", "automation", "compose", "templates", "settings"];

export function demoScout({ messages = [], snapshot = {} }) {
  const text = (messages[messages.length - 1]?.content || "").toLowerCase();
  const { needReply = [], followUps = [], upcoming = [], week = {}, contacts = [] } = snapshot;
  const say = (reply, actions = []) => ({ reply, actions });

  const minutes = text.match(/(\d{1,2})\s*-?\s*min/);
  if (/focus|timer|pomodoro/.test(text)) { const m = Math.min(60, Math.max(5, Number(minutes?.[1]) || 25)); return say(`Starting a ${m}-minute focus session.`, [{ name: "start_focus", input: { minutes: m } }]); }

  const page = PAGES.find((p) => new RegExp(`\\b(open|go to|show|take me to)\\b.*\\b${p}\\b`).test(text));
  if (page) return say(`Opening ${page}.`, [{ name: "open_page", input: { page } }]);

  if (/\b(draft|write|reply to|respond|answer)\b/.test(text) && !/follow/.test(text)) {
    const who = find(text, needReply);
    if (who.length === 1) return say(`I've opened a reply draft to ${who[0].name}. Read it over and send it yourself when it's right.`, [{ name: "draft_reply", input: { email: who[0].email } }]);
    if (!needReply.length) return say("Nobody is waiting on a reply right now.");
    return say(`Who should I draft a reply to? Waiting on you: ${names(needReply, 4)}.`);
  }
  if (/follow/.test(text) && /\b(draft|write|send|do|start)\b/.test(text)) {
    const who = find(text, followUps);
    if (who.length === 1) return say(`I've opened a follow-up to ${who[0].name} in Compose. Nothing is sent until you send it.`, [{ name: "draft_follow_up", input: { email: who[0].email } }]);
    if (!followUps.length) return say("Nobody is due a follow-up right now.");
    return say(`Who should I follow up with? Due now: ${names(followUps, 4)}.`);
  }

  if (/first|should i do|plan|priorit|today/.test(text)) {
    const steps = [];
    if (needReply[0]) steps.push(`answer ${needReply[0].name}, who has waited ${needReply[0].days} days`);
    if (followUps.length) steps.push(`follow up with ${names(followUps, 2)}`);
    if (week.goal > week.sent) steps.push(`send ${week.goal - week.sent} more emails to reach this week's goal of ${week.goal}`);
    return say(steps.length ? `First, ${steps.join(". Then ")}.` : "You're all caught up. A good day to reach out to someone new.");
  }
  if (/wait|reply|replies|owe|need/.test(text)) return say(needReply.length ? `${needReply.length} ${needReply.length === 1 ? "person is" : "people are"} waiting on a reply: ${names(needReply, 4)}. ${needReply[0].name} has waited longest, ${needReply[0].days} days.` : "Nobody is waiting on a reply.");
  if (/follow/.test(text)) return say(followUps.length ? `${followUps.length} ${followUps.length === 1 ? "person is" : "people are"} due a follow-up: ${names(followUps, 4)}.` : "Nobody is due a follow-up.");
  if (/call|calendar|next|meeting|event|deadline/.test(text)) return say(upcoming[0] ? `Next up is ${upcoming[0].title} on ${when(upcoming[0])}.${upcoming[1] ? ` After that, ${upcoming[1].title} on ${when(upcoming[1])}.` : ""}` : "Nothing is on your calendar.");
  if (/week|sent|many|goal|rate|stats|numbers/.test(text)) return say(`This week you've sent ${week.sent} of ${week.goal} emails, with ${week.replies} ${week.replies === 1 ? "reply" : "replies"} (${week.replyRate}%) and ${week.calls} ${week.calls === 1 ? "call" : "calls"} booked.`);
  const person = find(text, contacts)[0];
  if (person) return say(`${person.name}${person.firm ? ` is at ${person.firm}` : ""} and is in the "${person.stage}" stage.`, [{ name: "open_contact", input: { email: person.email } }]);
  return say("This is the demo, so I only know a few things: who's waiting on you, follow-ups, this week's numbers, your calendar, and I can start a focus session, open a page or open a reply draft.");
}
