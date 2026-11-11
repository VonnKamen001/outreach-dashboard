import Skeleton from "../components/Skeleton.jsx";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FlaskConical, Plus, Trash2 } from "lucide-react";
import Explainer from "../components/Explainer.jsx";
import { useOutreach } from "../lib/data.jsx";
import { fmtHours } from "../lib/stats.js";

const blank = { id: "", name: "", subject: "", body: "", abTest: false, b: { subject: "", body: "" } };

// Stats for one template (and each A/B variant) from the email log.
function statsFor(emails, t) {
  const es = emails.filter((e) => e.templateId ? e.templateId === t.id : e.template === t.name);
  const calc = (list) => {
    const r = list.filter((e) => e.repliedAt);
    const hrs = r.map((e) => e.responseHours).filter((h) => h != null).sort((a, b) => a - b);
    return { sent: list.length, replyRate: list.length ? Math.round((r.length / list.length) * 100) : 0, median: hrs.length ? hrs[Math.floor(hrs.length / 2)] : null };
  };
  return { all: calc(es), a: calc(es.filter((e) => e.variant !== "B")), b: calc(es.filter((e) => e.variant === "B")) };
}

export default function Templates() {
  const { templates, emails, save, loading } = useOutreach();
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(blank);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rows = useMemo(() => templates.map((t) => ({ t, s: statsFor(emails, t) })).sort((x, y) => y.s.all.sent - x.s.all.sent), [templates, emails]);
  const best = rows.filter((r) => r.s.all.sent >= 3).sort((x, y) => y.s.all.replyRate - x.s.all.replyRate)[0];

  const pick = (t) => { setSelected(t.id); setForm({ ...blank, ...t, b: t.b || { subject: "", body: "" } }); setConfirmDelete(false); };
  const startNew = () => { setSelected("new"); setForm(blank); setConfirmDelete(false); };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setB = (k) => (e) => setForm({ ...form, b: { ...form.b, [k]: e.target.value } });

  const submit = async () => {
    const r = await save("template", { action: "upsert", template: form }, `Saved “${form.name}”`).catch(() => null);
    if (r?.template) { setSelected(r.template.id); setForm({ ...blank, ...r.template, b: r.template.b || { subject: "", body: "" } }); }
  };
  const remove = async () => {
    await save("template", { action: "delete", template: { id: form.id } }, `Deleted “${form.name}”`).catch(() => {});
    setSelected(null); setForm(blank); setConfirmDelete(false);
  };

  const current = rows.find((r) => r.t.id === selected);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-[28px] leading-tight sm:text-[32px]">Templates</h1>
          <p className="muted text-[12px]">{best ? `Best performer: “${best.t.name}” at ${best.s.all.replyRate}% replies` : "Write once, personalize with {first_name}, {firm}, {role}, {school}"}</p>
        </div>
        <button onClick={startNew} className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[12px] font-medium text-white"><Plus size={13} /> New template</button>
      </header>

      {loading ? <Skeleton className="h-64" /> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ul className="flex flex-col gap-2">
            {rows.map(({ t, s }, i) => (
              <motion.li key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <button onClick={() => pick(t)} className={`tile w-full rounded-[18px] p-3.5 text-left ${selected === t.id ? "ring-2 ring-accent" : ""}`}>
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{t.name}</span>
                    {t.abTest && <span className="flex items-center gap-1 rounded-full bg-accent/20 px-2 py-0.5 text-[10px]"><FlaskConical size={10} /> A/B</span>}
                  </span>
                  <span className="faint mt-0.5 block truncate text-[11px]">{t.subject}</span>
                  <span className="mt-2.5 grid grid-cols-3 gap-2 text-[11px]">
                    <span><b className="tabular font-medium">{s.all.sent}</b> <span className="faint">sent</span></span>
                    <span><b className="tabular font-medium">{s.all.replyRate}%</b> <span className="faint">reply</span></span>
                    <span><b className="tabular font-medium">{fmtHours(s.all.median)}</b> <span className="faint">to reply</span></span>
                  </span>
                </button>
              </motion.li>
            ))}
          </ul>

          <section className="tile flex min-w-0 flex-col gap-3 rounded-[20px] p-4">
            {!selected ? (
              <p className="faint grid min-h-[260px] place-items-center text-center text-[12px]">Pick a template to edit it, see how it performs, and get an AI read on it.</p>
            ) : (
              <>
                <Field id="t-name" label="Name" value={form.name} onChange={set("name")} placeholder="e.g. Alumni coffee chat" />
                <Variant label={form.abTest ? "Version A" : null} subject={form.subject} body={form.body} onSubject={set("subject")} onBody={set("body")} idp="a" />
                <label className="flex items-center gap-2 text-[12px]">
                  <input type="checkbox" checked={form.abTest} onChange={(e) => setForm({ ...form, abTest: e.target.checked })} className="h-4 w-4 accent-[#3d7cf5]" />
                  A/B test a second version (Compose alternates between them)
                </label>
                {form.abTest && <Variant label="Version B" subject={form.b.subject} body={form.b.body} onSubject={setB("subject")} onBody={setB("body")} idp="b" />}

                {current && current.t.abTest && (
                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    {[["A", current.s.a], ["B", current.s.b]].map(([k, v]) => (
                      <div key={k} className="rounded-xl border border-[var(--edge)] p-2.5">
                        <p className="faint text-[10px]">Version {k}</p>
                        <p className="tabular"><b className="font-medium">{v.replyRate}%</b> reply · {v.sent} sent</p>
                      </div>
                    ))}
                    <p className="faint col-span-2 text-[11px]">{current.s.a.sent + current.s.b.sent < 20 ? "Send about 10 of each before picking a winner." : current.s.a.replyRate === current.s.b.replyRate ? "Neck and neck so far." : `Version ${current.s.a.replyRate > current.s.b.replyRate ? "A" : "B"} is ahead.`}</p>
                  </div>
                )}

                <Explainer key={`${form.id}-${form.subject}`} subject={form.subject} body={form.body} compact />

                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <button onClick={submit} className="rounded-full bg-accent px-4 py-1.5 text-[12px] font-medium text-white">Save template</button>
                  {form.id && <Link to={`/compose?template=${encodeURIComponent(form.id)}`} className="tile rounded-full px-3.5 py-1.5 text-[12px] font-medium">Use in Compose</Link>}
                  {form.id && (confirmDelete ? (
                    <span className="flex items-center gap-2 text-[12px]">Delete it?
                      <button onClick={remove} className="rounded-full bg-[#f87171] px-3 py-1 text-[11px] font-medium text-white">Delete</button>
                      <button onClick={() => setConfirmDelete(false)} className="tile rounded-full px-3 py-1 text-[11px]">Keep</button>
                    </span>
                  ) : (
                    <button onClick={() => setConfirmDelete(true)} className="faint ml-auto flex items-center gap-1 text-[11px] hover:text-[var(--ink)]"><Trash2 size={12} /> Delete</button>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Variant({ label, subject, body, onSubject, onBody, idp }) {
  return (
    <div className="flex flex-col gap-2">
      {label && <p className="faint text-[10px] font-semibold uppercase tracking-[0.12em]">{label}</p>}
      <Field id={`t-subj-${idp}`} label="Subject" value={subject} onChange={onSubject} />
      <label htmlFor={`t-body-${idp}`} className="flex flex-col gap-1">
        <span className="faint text-[11px]">Message</span>
        <textarea id={`t-body-${idp}`} rows={8} value={body} onChange={onBody} className="tile resize-y rounded-2xl px-3 py-2.5 text-[12px] leading-relaxed outline-none" />
      </label>
    </div>
  );
}

function Field({ id, label, ...props }) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="faint text-[11px]">{label}</span>
      <input id={id} {...props} className="tile rounded-xl px-3 py-2 text-[12px] outline-none placeholder:text-[var(--ink-faint)]" />
    </label>
  );
}
