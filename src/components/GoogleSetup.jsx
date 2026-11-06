// Step-by-step guide for creating Google keys, then two boxes to paste them in.
// The site checks the keys with Google and stores them encrypted, so nobody has to touch Netlify.
import { useState } from "react";
import { Check, ChevronDown, Copy, ExternalLink, Loader2 } from "lucide-react";
import { api } from "../lib/api.js";

const Ext = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold underline underline-offset-2">
    {children} <ExternalLink size={11} />
  </a>
);

function CopyBox({ value, label = "Copy" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch {}
  };
  return (
    <span className="mt-1.5 flex items-center gap-2">
      <code className="tile min-w-0 flex-1 truncate rounded-lg px-2.5 py-1.5 text-[11px]">{value}</code>
      <button type="button" onClick={copy} className="tile inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium">
        {done ? <Check size={12} /> : <Copy size={12} />} {done ? "Copied" : label}
      </button>
    </span>
  );
}

export default function GoogleSetup({ redirectUri, email, onSaved }) {
  const [id, setId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(0);

  const save = async () => {
    setBusy(true); setError("");
    try { onSaved(await api.connectGoogle(id, secret)); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  const steps = [
    {
      title: "Make a Google Cloud project",
      body: <>Open <Ext href="https://console.cloud.google.com/projectcreate">Google Cloud → New project</Ext>, name it anything (like "Outreach"), and click <b>Create</b>. Make sure the new project is selected at the top of the page.</>,
    },
    {
      title: "Turn on Gmail and Calendar",
      body: <>Open <Ext href="https://console.cloud.google.com/apis/library/gmail.googleapis.com">Gmail API</Ext> and click <b>Enable</b>. Then open <Ext href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com">Google Calendar API</Ext> and click <b>Enable</b> too.</>,
    },
    {
      title: "Set up the sign-in screen",
      body: <>Open <Ext href="https://console.cloud.google.com/auth/overview">Google Auth Platform</Ext> and click <b>Get started</b>. Give the app a name, pick your email for support, choose <b>External</b>, and finish. Then go to <b>Audience</b> and click <b>Publish app</b>, then <b>Confirm</b>. (If you skip this, Google signs you out of Gmail here every 7 days.) When you sign in later, Google will warn that the app isn't verified. That's normal for an app you made yourself: click <b>Advanced</b>, then <b>Continue</b>.</>,
    },
    {
      title: "Create the keys",
      body: <>Open <Ext href="https://console.cloud.google.com/auth/clients/create">Clients → Create client</Ext>. Choose <b>Web application</b>. Under <b>Authorized redirect URIs</b>, click <b>Add URI</b> and paste this:
        <CopyBox value={redirectUri} />
        Click <b>Create</b>. Google shows a <b>Client ID</b> and <b>Client secret</b>. Copy them into the boxes below.</>,
    },
  ];

  return (
    <div className="mt-3 flex flex-col gap-3 text-[12.5px]">
      <p className="muted">Gmail needs a free set of Google keys made for this site. It takes about 5 minutes and you only do it once.</p>
      <ol className="flex flex-col gap-1.5">
        {steps.map((s, i) => (
          <li key={i} className="rounded-[14px] border border-[var(--edge)] bg-white/[0.04]">
            <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-[11px] font-semibold">{i + 1}</span>
              <span className="flex-1 font-semibold">{s.title}</span>
              <ChevronDown size={14} className={`transition ${open === i ? "rotate-180" : ""}`} />
            </button>
            {open === i && (
              <div className="muted flex flex-col gap-2 px-3 pb-3 pl-12 leading-relaxed">
                <p>{s.body}</p>
                {i < steps.length - 1 && (
                  <button type="button" onClick={() => setOpen(i + 1)} className="self-start rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[var(--ink)]">Done, next step</button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Client ID (ends in .apps.googleusercontent.com)" spellCheck={false} autoComplete="off"
          className="tile min-w-0 rounded-[12px] px-3 py-2 text-[12.5px] outline-none placeholder:text-[var(--ink-faint)]" />
        <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Client secret (starts with GOCSPX-)" type="password" spellCheck={false} autoComplete="off"
          className="tile min-w-0 rounded-[12px] px-3 py-2 text-[12.5px] outline-none placeholder:text-[var(--ink-faint)]" />
      </div>
      {error && <p className="text-[12px] text-red-300">{error}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="faint text-[11px]">Checked with Google, then stored encrypted on this site.</p>
        <button type="button" onClick={save} disabled={busy || !id.trim() || !secret.trim()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">
          {busy && <Loader2 size={13} className="animate-spin" />} Save keys
        </button>
      </div>
    </div>
  );
}
