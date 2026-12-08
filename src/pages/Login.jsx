// Sign in: one trip to Google, which also connects Gmail. Each Google account gets its own Callback.
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Mail } from "lucide-react";
import { api } from "../lib/api.js";

const PROBLEMS = {
  access_denied: "Sign-in was cancelled on Google's page. Try again when you're ready.",
  state: "That sign-in took too long or was opened in another tab. Try again.",
  no_refresh_token: "Google didn't finish connecting Gmail. Try again.",
};

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function Login() {
  const [busy, setBusy] = useState(false);
  const [problem] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("gmail") !== "error") return "";
    return PROBLEMS[q.get("reason")] || "Google sign-in didn't work. Try again.";
  });

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="panel w-full max-w-sm rounded-[26px] p-7"
      >
        <span className="tile grid h-10 w-10 place-items-center rounded-full"><Mail size={15} /></span>
        <h1 className="display mt-5 text-[30px] leading-tight">Sign in to Callback</h1>
        <p className="muted mt-1 text-[13px] leading-relaxed">Use the Gmail account you send outreach from. Callback sends, tracks replies and saves drafts in that account, and nobody else can see your data.</p>

        {problem && <p role="alert" className="mt-4 text-[12px] text-[var(--warn)]">{problem}</p>}

        <button
          onClick={() => { setBusy(true); api.signIn(); }}
          disabled={busy}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-full bg-white py-2.5 text-[13px] font-medium text-slate-800 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <GoogleMark /> {busy ? "Opening Google…" : "Continue with Google"} {!busy && <ArrowRight size={14} />}
        </button>

        <p className="faint mt-5 text-[11px] leading-relaxed">Callback is in early access. If Google says the app isn't verified, choose Advanced, then Go to Callback. If Google blocks you, ask the person who invited you to add your email.</p>
      </motion.div>
    </div>
  );
}
