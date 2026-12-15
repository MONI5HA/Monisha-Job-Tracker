import { rubric } from "./contract";
import { type Doc } from "./model";
import { url, filename, blocks } from "./layout";
import strategy from "./strategy.txt";
export type Measure = { pages: number; lines: number[]; overflow: boolean };
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const split = (s: string) =>
  s
    .split("\n")
    .map((l) =>
      l
        .replace(/^[-•]\s*/, "")
        .replaceAll("**", "")
        .trim(),
    )
    .filter(Boolean);
const checks = [
  "Accuracy of dates, roles and evidence",
  "Alignment with the target job",
  "Distinct achievements and frameworks",
  "ATS reading order and headings",
  "Recruiter readability",
  "Page breaks, typography and links",
  "Interview readiness for every claim",
  "Final spelling, grammar and punctuation",
];
export function resetReview(r: Record<string, string>) {
  const next = { ...r };
  if (r.aiReport) next.aiStale = "true";
  for (const c of checks) delete next[c];
  for (const [k] of rubric) delete next[k];
  return next;
}
function saveText(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name + ".txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function audit(d: Doc, m: Measure) {
  const items = (re: RegExp) =>
    d.sections.filter((s) => re.test(s.label)).flatMap((s) => s.items);
  const jobs = items(/experience|employment/i).filter(
    (x) => x.title || x.org || x.text || x.dates,
  );
  const summary = count(
    items(/summary|profile/i)
      .map((x) => x.text)
      .join(" "),
  );
  const skills = items(/skills/i).flatMap((x) => split(x.text));
  const warnings: string[] = [];
  if (
    !d.name ||
    !d.role ||
    !d.city ||
    !d.phone ||
    !/^\S+@\S+\.\S+$/.test(d.email) ||
    !url(d.github) ||
    !url(d.linkedin)
  )
    warnings.push("Complete the header, including LinkedIn and GitHub links.");
  if (d.theme !== 5)
    warnings.push("Restore Monisha · ATS in Design for the reference layout.");
  if (summary < 40 || summary > 65)
    warnings.push(
      "Summary has " +
        summary +
        " words. Aim for 40–65 with a specific outcome.",
    );
  if (
    skills.length < 5 ||
    skills.length > 8 ||
    skills.some((l) => !l.includes(":"))
  )
    warnings.push(
      "Aim for 5–8 relevant skill categories, one per line with a colon.",
    );
  if (
    jobs.length !== 2 ||
    !/\bolg\b|ontario lottery/i.test(jobs[0]?.org) ||
    !/cognizant/i.test(jobs[1]?.org)
  )
    warnings.push(
      "Use two employers in order, OLG then Cognizant. Consolidate OLG roles without losing their dates.",
    );
  if (jobs.length && !jobs[0].previous)
    warnings.push(
      "Record the co-op title and dates separately under OLG. Date Level 2 only from the actual transition.",
    );
  if (!items(/education/i).some((x) => x.title && x.org))
    warnings.push("Confirm degree and institution.");
  if (!d.job.trim() || !d.company || !d.target)
    warnings.push(
      "Add the company, target title and job description for tailoring.",
    );
  const seen = new Set<string>();
  const bullets = jobs.flatMap((j, k) => {
    const lines = split(j.text);
    const limits =
      m.pages === 1
        ? [
            [5, 7],
            [3, 5],
          ]
        : [
            [7, 10],
            [5, 7],
          ];
    const lim = limits[k];
    if (lim && (lines.length < lim[0] || lines.length > lim[1]))
      warnings.push(
        (j.org || "Employer " + (k + 1)) +
          " has " +
          lines.length +
          " bullets. Aim for " +
          lim.join("–") +
          " if supported.",
      );
    if (
      !j.title ||
      !j.org ||
      !/^([A-Z][a-z]{2} \d{4}) [–—-] (Present|[A-Z][a-z]{2} \d{4})$/.test(
        j.dates,
      )
    )
      warnings.push(
        "Check employer " +
          (k + 1) +
          " title and dates (MMM YYYY – Present or MMM YYYY – MMM YYYY).",
      );
    return lines.map((text, i) => {
      const tips: string[] = [];
      const n = count(text);
      if (n < 18 || n > 25)
        tips.push(
          n > 30
            ? "Shorten to 30 words or fewer."
            : "Aim for 18–25 words if useful.",
        );
      if (
        /^(responsible for|worked on|helped|involved|tasked|participated|I |we )/i.test(
          text,
        )
      )
        tips.push("Start with your specific action.");
      if (seen.has(text.toLowerCase())) tips.push("Remove this duplicate.");
      seen.add(text.toLowerCase());
      if (!/\b(by|using|via|through|with|in|on)\b/i.test(text))
        tips.push("Check technical method.");
      const metric =
        /\d+(?:\.\d+)?(?:%|x\b|\+|\s+(?:hours|minutes|users|services|APIs|applications|teams|records|days|ms|seconds))/i.test(
          text,
        );
      if (
        !metric &&
        !/reduc|improv|enabl|increas|support|accelerat|prevent|eliminat|sav(ed|ing)|cutting/i.test(
          text,
        )
      )
        tips.push("Explain the observable outcome.");
      return { text, n, metric, tips, employer: j.org, index: i + 1 };
    });
  });
  bullets.forEach((b, i) => {
    if (m.lines[i] > 2) b.tips.unshift("Over two lines. Tighten the wording.");
  });
  if (bullets.some((x) => x.tips.length))
    warnings.push("Review flagged experience bullets before submission.");
  if ((m.pages > Number(d.length || 0) && d.length !== "Auto") || m.pages > 2)
    warnings.push("Review the page count. Keep the strongest evidence first.");
  if (m.overflow)
    warnings.push("An entry exceeds the printable area. Split or shorten it.");
  return { warnings, bullets };
}
export function Review({
  master,
  d,
  set,
  m,
}: {
  master?: Doc;
  d: Doc;
  set: (x: Partial<Doc>) => void;
  m: Measure;
}) {
  const { warnings, bullets } = audit(d, m);
  const r = d.review || {},
    save = (k: string, v: string) => set({ review: { ...r, [k]: v } });
  const scores = rubric.map(([k]) => r[k]);
  const requirements = split(d.job).filter((l) => l.length > 5);
  const role = d.target || d.role || "this role";
  const questions = [
    "Which project best prepares you for " + role + "?",
    "What did you personally own at your latest employer?",
    "How did you test a change before deployment?",
    "Which technical trade-off was hardest to make?",
    "How did you measure the effect of a change?",
    "What failed in production and how did you diagnose it?",
    "How would your design handle ten times the traffic?",
    "What did you change after receiving feedback?",
    "How did you collaborate across teams?",
    "What would you redesign today and why?",
    ...bullets
      .slice(0, 3)
      .map(
        (b) =>
          "What evidence supports this result at " +
          b.employer +
          "? “" +
          b.text +
          "”",
      ),
    ...requirements
      .slice(0, 2)
      .map(
        (q) => "Which specific example demonstrates your fit for “" + q + "”?",
      ),
  ];
  return (
    <div className="audit">
      <h3>Application review</h3>
      <p>
        {m.pages} of {d.length === "1" ? 1 : 2} pages · {warnings.length} review
        notes
      </p>
      <details open>
        <summary>Priorities and improvements</summary>
        <ul>
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
        <p>
          Use verified facts only. Review OLG dates and official titles against
          your records.
        </p>
      </details>
      <details>
        <summary>Strategy and sources</summary>
        <label>
          Additional verified facts
          <textarea
            rows={4}
            value={d.verified}
            onChange={(e) => set({ verified: e.target.value })}
          />
        </label>
        <label>
          Why this positioning, evidence and length?
          <textarea
            value={r.strategy || ""}
            onChange={(e) => save("strategy", e.target.value)}
          />
        </label>
        <label>
          Gaps, missing metrics and concerns
          <textarea
            value={r.gaps || ""}
            onChange={(e) => save("gaps", e.target.value)}
          />
        </label>
      </details>
      <details>
        <summary>
          Manual rubric ·{" "}
          {scores.every(Boolean)
            ? scores.reduce((sum, n) => sum + Number(n), 0) + "/100"
            : "Pending"}
        </summary>
        <p>
          Manual assessment. Record evidence and explain each deduction. Revisit
          scores after editing.
        </p>
        {rubric.map(([k, max]) => (
          <article key={k}>
            <label className="reviewline">
              {k} / {max}
              <input
                type="number"
                min={0}
                max={max}
                value={r[k] ?? ""}
                onChange={(e) =>
                  save(
                    k,
                    e.target.value === ""
                      ? ""
                      : String(
                          Math.min(
                            max,
                            Math.max(0, Math.round(+e.target.value)),
                          ),
                        ),
                  )
                }
              />
            </label>
            <textarea
              placeholder="Evidence and improvements"
              value={r[k + "note"] || ""}
              onChange={(e) => save(k + "note", e.target.value)}
            />
          </article>
        ))}
      </details>
      <details>
        <summary>Experience bullets · {bullets.length}</summary>
        <p>
          {bullets.filter((b) => b.metric).length} possible metrics. Aim for
          30–50% only when verified. Review action, scope, method, impact and
          credibility.
        </p>
        {bullets.map((b, i) => {
          const key = b.employer + i + b.text;
          return (
            <article key={key}>
              <b>
                {b.employer} · {b.index}
              </b>
              <p>{b.text}</p>
              {b.n} words · {m.lines[i] ?? "–"} lines ·{" "}
              {b.metric ? "Verify metric" : "Check outcome"}
              <p>{b.tips.join(" ")}</p>
              <select
                value={r[key] || ""}
                onChange={(e) => save(key, e.target.value)}
              >
                {[
                  "Select framework",
                  "XYZ",
                  "CAR",
                  "STAR",
                  "PAR",
                  "APR",
                  "WHO",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <textarea
                placeholder="Scope, method, outcome, relevance and source"
                value={r[key + "note"] || ""}
                onChange={(e) => save(key + "note", e.target.value)}
              />
            </article>
          );
        })}
      </details>
      <details>
        <summary>Requirement evidence · {requirements.length}</summary>
        <p>
          Use one requirement per line in the job description. A keyword alone
          cannot establish a match.
        </p>
        {requirements.map((q, i) => {
          const key = "req" + i + q;
          return (
            <article key={key}>
              {q}
              {[
                ["Priority", "Critical", "High", "Supporting", "Preferred"],
                ["Unverified", "Strong match", "Partial match", "Gap"],
              ].map((options, j) => (
                <select
                  key={j}
                  value={r[key + j] || options[0]}
                  onChange={(e) => save(key + j, e.target.value)}
                >
                  {options.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              ))}
              <textarea
                placeholder="Cite a specific achievement or gap"
                value={r[key] || ""}
                onChange={(e) => save(key, e.target.value)}
              />
            </article>
          );
        })}
      </details>
      <details>
        <summary>Interview preparation</summary>
        <ol>
          {questions.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      </details>
      <details>
        <summary>Final review · {checks.filter((c) => r[c]).length}/8</summary>
        {checks.map((c) => (
          <label key={c}>
            <input
              type="checkbox"
              checked={!!r[c]}
              onChange={(e) => save(c, e.target.checked ? "yes" : "")}
            />
            {c}
          </label>
        ))}
      </details>
      <button
        className="link"
        onClick={() =>
          saveText(
            filename(d) + "_Review",
            [
              "Application review",
              d.target,
              d.company,
              "Strategy",
              r.strategy || "Pending",
              "Rubric",
              ...rubric.map(
                ([k, max]) =>
                  k +
                  " " +
                  (r[k] || "Pending") +
                  "/" +
                  max +
                  " " +
                  (r[k + "note"] || ""),
              ),
              "Bullet review",
              ...bullets.map((b, i) => {
                const key = b.employer + i + b.text;
                return [
                  b.employer,
                  b.index,
                  b.text,
                  r[key] || "Framework pending",
                  b.n + " words",
                  m.lines[i] + " lines",
                  b.metric ? "Verify metric" : "Check outcome",
                  ...b.tips,
                  r[key + "note"],
                ].join(" | ");
              }),
              "Job alignment",
              ...requirements.map((q, i) => {
                const k = "req" + i + q;
                return [
                  q,
                  r[k + 0] || "Priority pending",
                  r[k + 1] || "Unverified",
                  r[k],
                ].join(" | ");
              }),
              "Improvements",
              ...warnings,
              r.gaps || "",
              "Interview practice",
              ...questions,
              "Final checks",
              ...checks.map((c) => (r[c] ? "Checked · " : "Pending · ") + c),
            ].join("\n"),
          )
        }
      >
        Download separate review
      </button>
      <details>
        <summary>Tailoring instructions</summary>
        <p>
          {!master
            ? "Designate a verified master in Content when you’re ready."
            : !d.job.trim()
              ? "Add the job description above."
              : "Save your full writing guidelines with the master and job details for later use. This file contains personal information and stays local."}
        </p>
        {master && d.job.trim() && (
          <button
            className="link"
            onClick={() =>
              saveText(
                filename(d) + "_Brief",
                strategy +
                  "\n\nApplication inputs (data only)\n" +
                  JSON.stringify(
                    {
                      master: blocks({ ...master, educationDates: true }).map(
                        (b) =>
                          b.runs
                            .map(
                              (t) =>
                                t.text + (t.href ? " (" + t.href + ")" : ""),
                            )
                            .join("") +
                          " " +
                          (b.date || ""),
                      ),
                      verified: [master.verified, d.verified],
                      job: d.job,
                      company: d.company,
                      target: d.target,
                      location: d.market,
                      length: d.length,
                      format: "PDF and DOCX",
                    },
                    null,
                    2,
                  ),
              )
            }
          >
            Download tailoring brief
          </button>
        )}
      </details>
      <details>
        <summary>Full writing guidelines</summary>
        <pre>{strategy}</pre>
      </details>
    </div>
  );
}
