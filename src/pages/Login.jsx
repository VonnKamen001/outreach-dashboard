// Only shown when the app password is turned on (see netlify/functions/_lib/config.mjs).
import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Lock } from "lucide-react";
import { api } from "../lib/api.js";

export default function Login({ onSuccess }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      setError(err.status === 401 ? "That password didn't work." : err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="panel w-full max-w-sm rounded-[26px] p-7"
      >
        <span className="tile grid h-10 w-10 place-items-center rounded-full"><Lock size={15} /></span>
        <h1 className="display mt-5 text-[30px] leading-tight">Welcome back, Vonn</h1>
        <p className="muted mt-1 text-[12px]">Enter your password to open the dashboard.</p>

        <label htmlFor="pw" className="sr-only">Password</label>
        <input
          id="pw" type="password" autoFocus autoComplete="current-password"
          value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
          className="tile mt-6 w-full rounded-full px-4 py-2.5 text-[13px] outline-none placeholder:text-[var(--ink-faint)]"
        />
        {error && <p role="alert" className="mt-3 text-[12px] text-[var(--warn)]">{error}</p>}

        <button disabled={busy || !password} className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-accent py-2.5 text-[13px] font-medium text-white transition hover:brightness-110 disabled:opacity-50">
          {busy ? "Checking…" : "Open dashboard"} <ArrowRight size={14} />
        </button>
      </motion.form>
    </div>
  );
}
