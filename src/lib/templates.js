// Starter templates. Merge fields: {first_name}, {firm}, {role}, {school}
export const FIELDS = ["first_name", "firm", "role", "school"];

export const TEMPLATES = [
  {
    id: "alumni-coffee",
    name: "Alumni coffee chat",
    subject: "{school} student — quick chat about {firm}?",
    body: `Hi {first_name},

I'm Vonn Kamen, a first-year at UC San Diego studying Business Economics and Mathematics. I saw that you went to {school} and are now a {role} at {firm}, and I'd love to hear how you made that jump.

Would you have 15 minutes for a call in the next couple of weeks? I'm happy to work around your schedule.

Thank you,
Vonn Kamen
UC San Diego '30 · Business Economics & Mathematics`,
  },
  {
    id: "recruiter-intro",
    name: "Recruiter intro",
    subject: "UCSD student interested in {firm}'s internship programs",
    body: `Hi {first_name},

My name is Vonn Kamen, and I'm a first-year at UC San Diego studying Business Economics and Mathematics. I'm very interested in {firm} and wanted to introduce myself ahead of recruiting.

Are there any early-insight programs, events, or roles for underclassmen I should keep an eye on? I'd be grateful for any guidance.

Best,
Vonn Kamen
UC San Diego '30`,
  },
  {
    id: "analyst-cold",
    name: "Analyst cold email",
    subject: "Question about your path to {firm}",
    body: `Hi {first_name},

I'm Vonn Kamen, a first-year at UC San Diego. I came across your profile while researching {firm} and was impressed by your path to becoming a {role}.

I'm working toward a career in investment banking and would really value 10–15 minutes of your perspective on the role and how you prepared for it.

Thanks so much for considering it,
Vonn Kamen
UC San Diego '30`,
  },
  {
    id: "post-event",
    name: "Post-event follow-up",
    subject: "Great meeting you — thank you, {first_name}",
    body: `Hi {first_name},

Thank you for taking the time to talk with me. I really enjoyed hearing about your work as a {role} at {firm}.

If you're open to it, I'd love to stay in touch and possibly set up a short call to learn more.

Best regards,
Vonn Kamen
UC San Diego '30`,
  },
];

// Starter templates for everyone else: nothing about the owner in them, just the name they gave in setup.
// (TEMPLATES above are the owner's own, kept as they were.)
export function starterTemplates(myName = "") {
  const me = myName.trim() || "your name";
  const sign = myName.trim() || "";
  const end = (closing) => (sign ? `${closing},\n${sign}` : `${closing},`);
  return [
    {
      id: "alumni-coffee",
      name: "Alumni coffee chat",
      subject: "{school} student — quick chat about {firm}?",
      body: `Hi {first_name},\n\nI'm ${me}, a student working toward a career in finance. I saw that you went to {school} and are now a {role} at {firm}, and I'd love to hear how you made that jump.\n\nWould you have 15 minutes for a call in the next couple of weeks? I'm happy to work around your schedule.\n\n${end("Thank you")}`,
    },
    {
      id: "recruiter-intro",
      name: "Recruiter intro",
      subject: "Student interested in {firm}'s internship programs",
      body: `Hi {first_name},\n\nMy name is ${me}, and I'm very interested in {firm}. I wanted to introduce myself ahead of recruiting.\n\nAre there any early-insight programs, events, or roles for students I should keep an eye on? I'd be grateful for any guidance.\n\n${end("Best")}`,
    },
    {
      id: "analyst-cold",
      name: "Analyst cold email",
      subject: "Question about your path to {firm}",
      body: `Hi {first_name},\n\nI'm ${me}, a student researching {firm}. Your path to becoming a {role} stood out to me.\n\nI'm working toward a career in finance and would really value 10–15 minutes of your perspective on the role and how you prepared for it.\n\n${end("Thanks so much for considering it")}`,
    },
    {
      id: "post-event",
      name: "Post-event follow-up",
      subject: "Great meeting you — thank you, {first_name}",
      body: `Hi {first_name},\n\nThank you for taking the time to talk with me. I really enjoyed hearing about your work as a {role} at {firm}.\n\nIf you're open to it, I'd love to stay in touch and possibly set up a short call to learn more.\n\n${end("Best regards")}`,
    },
  ];
}

const TOKEN = /\{(name|first_name|firm|role|school)\}/g;
const fieldName = (key) => key === "name" ? "first_name" : key;

export const fill = (text, values) =>
  text.replace(TOKEN, (token, key) => values[fieldName(key)]?.trim() || token);

export const missingFields = (text, values) =>
  [...new Set(Array.from(text.matchAll(TOKEN), ([, key]) => fieldName(key)))].filter((field) => !values[field]?.trim());

export function previewParts(text, values) {
  const parts = [];
  let from = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [token, key] = match;
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    const field = fieldName(key);
    const value = values[field]?.trim();
    parts.push({ text: value || token, field, missing: !value });
    from = match.index + token.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
