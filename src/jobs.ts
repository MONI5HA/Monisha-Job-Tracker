import type { Doc } from "./model";
import type { JobReport } from "./contract";
export const stages = [
  "Saved",
  "Preparing",
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
];
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export function blank(resume = "") {
  return {
    id: String(crypto.randomUUID()),
    company: "",
    role: "",
    url: "",
    location: "",
    salary: "",
    work: "",
    description: "",
    status: "Saved",
    applied: "",
    deadline: "",
    follow: "",
    recruiter: "",
    referral: "",
    rounds: "",
    notes: "",
    letter: "",
    resume,
    created: today(),
    updated: Date.now(),
    history: [] as { date: string; status: string }[],
    submitted: null as Doc | null,
    analysis: null as null | {
      result: JobReport;
      signature: string;
      when: string;
    },
  };
}
export type Job = ReturnType<typeof blank>;
export function moveJob(j: Job, status: string, d?: Doc): Job {
  if (status === j.status) return j;
  const submitted = ["Applied", "Interview", "Offer"].includes(status);
  return {
    ...j,
    status,
    applied: j.applied || (submitted && status === "Applied" ? today() : ""),
    submitted: j.submitted || (submitted && d ? structuredClone(d) : null),
    history: [...j.history, { date: today(), status }],
  };
}
export function facts(d?: Doc) {
  return (
    d?.sections.flatMap((s, i) =>
      s.items.flatMap((x, j) => {
        const header = [x.title, x.org, x.dates].filter(Boolean).join(" | ");
        return [header, ...x.text.split("\n")]
          .map((line, k) => ({
            id: [i + 1, j + 1, k].join("."),
            section: s.label,
            context: header,
            text: line.replaceAll("**", "").trim(),
            kind: /skills|summary|profile/i.test(s.label)
              ? "listing"
              : "evidence",
          }))
          .filter((v) => v.text);
      }),
    ) || []
  );
}
export function signature(j: Job, d?: Doc) {
  const raw = JSON.stringify([j.description, j.resume, facts(d)]);
  let h = 0;
  for (let i = 0; i < raw.length; i++)
    h = (Math.imul(31, h) + raw.charCodeAt(i)) | 0;
  return String(h);
}
export function occurrences(text: string, term: string) {
  const esc = term
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return esc
    ? (
        text.match(
          new RegExp("(?<![a-z0-9+#])" + esc + "(?![a-z0-9+#])", "gi"),
        ) || []
      ).length
    : 0;
}
export function keywordRows(job: string, d?: Doc, report?: JobReport) {
  const text = facts(d)
    .map((f) => f.text)
    .join("\n");
  const stop = new Set(
    "the and to are you for with our from this job who can have will that your has all more into their work team including working years looking about must should may experience knowledge required skills strong such ability using like able proven other also related new need one join through what how across would role include available provide position company responsibilities preferred qualifications have excellent well plus understanding within using each".split(
      " ",
    ),
  );
  const terms = new Map<string, JobReport["keywords"][number]>();
  for (const t of report?.keywords || []) terms.set(t.term.toLowerCase(), t);
  for (const term of job.match(
    /(?:\.NET|[a-z][a-z0-9]*(?:[.\/-][a-z0-9]+)*(?:\+\+|#)?)/gi,
  ) || []) {
    const k = term.toLowerCase();
    if (
      !terms.has(k) &&
      !stop.has(k) &&
      (k.length > 2 || /^[A-Z]{1,2}$/.test(term) || ["go", "c#"].includes(k))
    )
      terms.set(k, { term, variants: [], group: "Posting terms" });
    if (terms.size >= 600) break;
  }
  return [...terms.values()]
    .map((t) => ({
      ...t,
      count: occurrences(job, t.term),
      found: occurrences(text, t.term),
      related: t.variants.filter((v) => occurrences(text, v)),
    }))
    .filter((t) => t.count)
    .sort((a, b) => b.count - a.count);
}
export const due = (j: Job) =>
  !["Rejected", "Offer"].includes(j.status) &&
  !!(
    (j.follow && j.follow <= today()) ||
    (!j.applied && j.deadline && j.deadline <= today())
  );

export function applicationFor(d: Doc, jobs: Job[]) {
  const prior = d.applicationId
    ? jobs.find((j) => j.id === d.applicationId)
    : jobs.find((j) => j.resume === d.id || j.submitted?.id === d.id);
  if (prior?.submitted) return prior;
  const start = prior || { ...blank(d.id), id: d.applicationId || d.id };
  const updated = {
    ...start,
    role: d.target || start.role || d.role,
    company: d.company || start.company,
    description: d.job || start.description,
    location: start.location || d.market,
    resume: d.id,
    updated: Date.now(),
  };
  if (!["Saved", "Preparing"].includes(start.status))
    return {
      ...updated,
      submitted: structuredClone(d),
      applied: start.applied || today(),
    };
  return moveJob(updated, "Applied", d);
}
