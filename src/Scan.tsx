import { useState } from "react";
import { facts, keywordRows, occurrences } from "./jobs";
import { metricCount } from "./metrics";
import { jobs } from "./tailor";
import type { Doc } from "./model";
import { call } from "./Coach";
import { jobReport, type JobReport } from "./contract";
const phrases =
  "system design|code reviews|REST APIs|event-driven systems|full-stack development|problem-solving|communication skills|production support|data layers|software development|machine learning|cloud environments|design principles|integration patterns|technical delivery|architecture patterns|AI tools|data structures|project management|unit testing|distributed systems|continuous integration|continuous delivery| Spring Boot|Power BI|SQL Server|React.js|Node.js|NodeJS|full stack|DevOps|microservices|scalability|performance|reliability|automation|collaboration|frontend|backend|NoSQL|SQL|TypeScript|JavaScript|Python|Java|C#|C++|.NET|GitHub|Git|Azure|AWS|GCP|Docker|Kubernetes|REST|APIs|CI/CD|GenAI|AI|React|Angular|Agile|Scrum|Kafka|Redis|PostgreSQL|Jira|Tableau|Excel|Terraform|Linux|HTML|CSS|security|testing|debugging|troubleshooting|leadership"
    .split("|")
    .map((x) => x.trim());
export function Scan({ d, master }: { d: Doc; master?: Doc }) {
  const [filter, setFilter] = useState("All"),
    [q, search] = useState(""),
    [ai, save] = useState<{ key: string; result: JobReport }>(),
    [busy, wait] = useState(false),
    [err, fail] = useState("");
  const sources = facts(d),
    key = JSON.stringify([d.job, sources, d.role]),
    report = ai?.key === key ? ai.result : undefined;
  const text = [d.role, ...sources.map((x) => x.text)].join("\n");
  const original = master
    ? facts(master)
        .map((x) => x.text)
        .join("\n")
    : "";
  const terms = new Map(
    keywordRows(d.job, d, report).map((t) => [t.term.toLowerCase(), t.term]),
  );
  for (const p of phrases)
    if (occurrences(d.job, p)) terms.set(p.toLowerCase(), p);
  const rows = [...terms.values()]
    .map((term) => {
      const alias = (
        {
          nodejs: "Node.js",
          "node.js": "NodeJS",
          react: "React.js",
          "full-stack": "full stack",
          "full stack": "full-stack",
          "rest apis": "RESTful APIs",
        } as Record<string, string>
      )[term.toLowerCase()];
      const exact = occurrences(text, term),
        found = exact || (alias ? occurrences(text, alias) : 0);
      const focus =
        phrases.some((p) => p.toLowerCase() === term.toLowerCase()) ||
        !!report?.keywords.some(
          (t) => t.term.toLowerCase() === term.toLowerCase(),
        ) ||
        /^[A-Z]{2,}$/.test(term);
      return {
        term,
        found,
        alias: exact ? "" : alias,
        count: occurrences(d.job, term),
        focus,
        available: !!occurrences(original, term),
      };
    })
    .sort(
      (a, b) =>
        Number(b.focus) - Number(a.focus) ||
        b.count - a.count ||
        a.term.localeCompare(b.term),
    );
  const main = rows.some((r) => r.focus) ? rows.filter((r) => r.focus) : rows;
  const missing = main.filter((r) => !r.found),
    score = main.length
      ? Math.round(100 * (1 - missing.length / main.length))
      : 0;
  const summary =
    d.sections
      .find((s) => /summary|profile/i.test(s.label))
      ?.items.map((i) => i.text)
      .join(" ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length || 0;
  const suggestions = missing.filter((r) => r.available).map((r) => r.term);
  async function deep() {
    wait(true);
    fail("");
    try {
      save({
        key,
        result: jobReport.parse(await call("posting", { job: d.job, sources })),
      });
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  if (!rows.length)
    return <p>Add a job description with specific skills to scan.</p>;
  return (
    <div className="scanner">
      <div className="scoreband">
        <strong>{score}%</strong>
        <div>
          <b>ATS match estimate</b>
          <div>
            {main.length - missing.length} of {main.length} priority terms
            matched
          </div>
        </div>
      </div>
      <details>
        <summary>How this score works</summary>Local keyword coverage. Each
        recognized skill or phrase counts once, including common spelling
        variants. If none are recognized, all extracted terms count. This
        estimate cannot predict screening decisions.
      </details>
      <h3>What to improve</h3>
      <ul>
        {suggestions.length > 0 && (
          <li>
            Already in your master — consider adding {suggestions.join(", ")}{" "}
            where relevant.
          </li>
        )}
        {missing.length > 0 && (
          <li>
            Check for evidence of{" "}
            {missing
              .slice(0, 5)
              .map((r) => r.term)
              .join(", ")}
            . Only include skills you can demonstrate.
          </li>
        )}
        {(summary < 40 || summary > 65) && (
          <li>
            Summary · {summary} words. Aim for 40–65 in one paragraph. Include a
            specific delivery outcome.
          </li>
        )}
        {jobs(d).map((x, i) => {
          const n = metricCount(x.text);
          return (
            <li key={i}>
              <b>{x.org}</b> ·{" "}
              {n > 1
                ? "Keep only your strongest verified measure."
                : n
                  ? "One measure detected. Check the source."
                  : "No measure detected. Add one verified count or outcome if available."}
            </li>
          );
        })}
        {report?.requirements
          .filter((r) => r.match !== "Direct")
          .map((r, i) => (
            <li key={"gap" + i}>
              <b>{r.skill}</b> · {r.action}
            </li>
          ))}
      </ul>
      <button disabled={busy} onClick={deep}>
        {busy ? "Analyzing…" : "Analyze requirements with AI"}
      </button>
      <p>
        Optional · One paid call sends this posting and resume sections to
        OpenAI. Adds job-specific phrases and evidence checks.
      </p>
      {err && <p role="alert">{err}</p>}
      <h3>Job keywords</h3>
      <input
        aria-label="Search keywords"
        placeholder="Search skills and phrases"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="filters">
        {["All", "Missing", "Matched", "Priority"].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th>Keyword</th>
            <th>Job</th>
            <th>Resume</th>
          </tr>
        </thead>
        <tbody>
          {rows
            .filter(
              (r) =>
                r.term.toLowerCase().includes(q.toLowerCase()) &&
                (filter === "All" ||
                  (filter === "Priority"
                    ? r.focus
                    : filter === "Matched"
                      ? r.found
                      : !r.found)),
            )
            .map((r) => (
              <tr key={r.term}>
                <td>
                  {r.term}
                  {r.focus ? " ★" : ""}
                  {r.alias && r.found ? " via " + r.alias : ""}
                </td>
                <td>{r.count}</td>
                <td style={{ color: r.found ? "#08765c" : "#ae421a" }}>
                  {r.found || "Missing"}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
