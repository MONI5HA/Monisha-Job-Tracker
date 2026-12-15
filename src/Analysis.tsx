import { useState, useMemo } from "react";
import { facts, keywordRows, signature, type Job } from "./jobs";
import { type Doc } from "./model";
import { Sparkles, Search, Download } from "lucide-react";
import { jobReport } from "./contract";
export function Analysis({
  j,
  d,
  save,
}: {
  j: Job;
  d?: Doc;
  save: (j: Job) => void;
}) {
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [query, filter] = useState(""),
    [missing, toggle] = useState(false);
  const sig = signature(j, d),
    report = sig === j.analysis?.signature ? j.analysis.result : null;
  const rows = useMemo(
    () => keywordRows(j.description, d, report || undefined),
    [j.description, d, report],
  );
  const sources = facts(d),
    compare = !!sources.length;
  const required =
    report?.requirements.filter((r) => r.priority === "Required") || [];
  const matched = required.filter((r) => r.match === "Direct").length;
  const coverage = rows.filter((t) => t.found).length;
  async function analyze() {
    wait(true);
    fail("");
    try {
      const r = await fetch("/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "posting",
          input: { job: j.description, sources },
        }),
      });
      if (r.status === 400)
        throw Error(
          "Posting or resume too large. Shorten the input and retry.",
        );
      const out = await r.json();
      if (!r.ok) throw Error(out.error || "Analysis failed.");
      save({
        ...j,
        analysis: {
          signature: sig,
          result: jobReport.parse(out),
          when: new Date().toLocaleString(),
        },
      });
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  function download() {
    if (!report) return;
    const lines = [
      j.company + " · " + j.role,
      report.mission,
      report.seniority,
      ...report.success,
      report.recommendation,
      report.positioning,
      "Potential screens",
      ...report.screens,
      "Inferred priorities",
      ...report.signals.map((s) =>
        [s.quote, s.inference, s.confidence, s.ask].join(" | "),
      ),
      "Requirements",
      ...report.requirements.map((r) =>
        [
          r.priority,
          r.skill,
          r.quote,
          r.match,
          r.reason,
          r.action,
          ...r.sourceIds.map((id) => sources.find((s) => s.id === id)?.text),
        ].join(" | "),
      ),
      "Concerns",
      ...report.concerns,
      "Interview questions",
      ...report.interview,
      "Keywords · posting / resume",
      ...rows.map(
        (t) => t.term + " · " + t.count + " / " + (compare ? t.found : "—"),
      ),
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([lines.join("\n\n")], { type: "text/plain" }),
    );
    a.download = (j.company || "Job") + "_analysis.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  return (
    <div className="insights">
      {busy && (
        <div className="busy">Reading the posting and checking evidence…</div>
      )}
      <div className="jobbox analysisTop">
        <div className="row">
          <Sparkles />
          <h2>Job analyzer</h2>
        </div>
        <p>
          {compare
            ? "Compare the posting with the selected resume."
            : "Analyze the role now. Link a resume to compare your evidence."}
        </p>
        <button
          className="primary"
          disabled={!j.description.trim() || busy}
          onClick={analyze}
        >
          <Sparkles />
          {report ? "Refresh analysis" : "Analyze with AI"}
        </button>
        <p className="fine">
          One paid OpenAI request sends the posting
          {compare ? " and selected resume sections" : ""}. Contact fields and
          tracker notes stay local. Remove sensitive details from pasted text.
        </p>
        {error && <p role="alert">{error}</p>}
        {j.analysis && !report && (
          <p>
            Inputs changed. Run the analysis again for an up-to-date comparison.
          </p>
        )}
        {report && (
          <>
            <button className="link" onClick={download}>
              <Download />
              Download report
            </button>
            <small>Analyzed {j.analysis?.when}</small>
          </>
        )}
      </div>
      {report && (
        <>
          <div className="jobbox">
            <h2>What the team needs</h2>
            <p>{report.mission}</p>
            <b>Seniority and ownership</b>
            <p>{report.seniority}</p>
            <b>What success looks like</b>
            <ul>
              {report.success.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
            <div className="guide">
              <b>{compare ? "Application priority" : "Who this suits"}</b>
              <p>{report.recommendation}</p>
              {report.positioning}
            </div>
            <h3>Potential screening questions</h3>
            {report.screens.length ? (
              <ul>
                {report.screens.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            ) : (
              <p>No explicit screens identified.</p>
            )}
          </div>
          <div className="jobbox">
            <h2>Reading between the lines</h2>
            <p>
              These are interpretations of the wording. Verify them with the
              recruiter.
            </p>
            {report.signals.map((s, i) => (
              <article key={i}>
                <small>{s.confidence} confidence</small>
                <blockquote>“{s.quote}”</blockquote>
                <b>{s.inference}</b>
                <p>Ask the recruiter — {s.ask}</p>
              </article>
            ))}
            {!report.signals.length && <p>No supported inferences found.</p>}
          </div>
          <div className="jobbox">
            <h2>Requirements and evidence</h2>
            {compare && required.length > 0 && (
              <p>
                {matched} of {required.length} explicit requirements have direct
                evidence. Review the citations below.
              </p>
            )}
            {["Required", "Preferred", "Responsibility", "Unspecified"].map(
              (priority) => {
                const group = report.requirements.filter(
                  (r) => r.priority === priority,
                );
                return group.length ? (
                  <details key={priority} open={priority === "Required"}>
                    <summary>
                      {priority} · {group.length}
                    </summary>
                    {group.map((r, i) => (
                      <article key={i}>
                        <small>{r.category}</small>
                        <h3>{r.skill}</h3>
                        {r.quote ? (
                          <blockquote>“{r.quote}”</blockquote>
                        ) : (
                          <p>Check wording against the posting.</p>
                        )}
                        {compare && (
                          <>
                            <em className={r.match === "Direct" ? "good" : ""}>
                              {r.match}
                            </em>
                            <p>{r.reason}</p>
                            {r.sourceIds.map((id) => {
                              const s = sources.find((s) => s.id === id);
                              return s ? (
                                <blockquote key={id}>
                                  {s.section} · {s.text}
                                </blockquote>
                              ) : null;
                            })}
                          </>
                        )}
                        <p>{r.action}</p>
                      </article>
                    ))}
                  </details>
                ) : null;
              },
            )}
          </div>
        </>
      )}
      <div className="jobbox">
        <h2>ATS keyword map</h2>
        {!j.description.trim() ? (
          <p>Paste a posting to see repeated terms immediately.</p>
        ) : (
          <>
            <p>
              {compare
                ? coverage +
                  " of " +
                  rows.length +
                  " terms appear in your resume. "
                : ""}
              Counts show mentions in the posting.{" "}
              {compare ? "Green indicates exact wording. " : ""}AI analysis adds
              grouped phrases and related terms. Keyword counts cannot predict
              an ATS decision.
            </p>
            <label className="search">
              <Search />
              <input
                placeholder="Find a skill"
                value={query}
                onChange={(e) => filter(e.target.value)}
              />
            </label>
            {compare && (
              <label>
                <input
                  type="checkbox"
                  checked={missing}
                  onChange={(e) => toggle(e.target.checked)}
                />{" "}
                Show missing wording only
              </label>
            )}
            {[...new Set(rows.map((r) => r.group))].map((group) => {
              const terms = rows.filter(
                (t) =>
                  t.group === group &&
                  (!compare || !missing || !t.found) &&
                  [t.term, ...t.variants]
                    .join(" ")
                    .toLowerCase()
                    .includes(query.toLowerCase()),
              );
              return terms.length ? (
                <details
                  key={group}
                  open={group !== "Posting terms" || !report || !!query}
                >
                  <summary>
                    {group} · {terms.length}
                  </summary>
                  {terms.map((t) => (
                    <em
                      className={!compare ? "neutral" : t.found ? "good" : ""}
                      key={t.term}
                      title={t.variants.join(", ")}
                    >
                      {t.term} ×{t.count}
                      {!t.found && t.related.length
                        ? " · related: " + t.related.join(", ")
                        : ""}
                    </em>
                  ))}
                </details>
              ) : null;
            })}
            <p className="fine">
              Only add skills you can demonstrate. Use the employer’s wording
              where accurate, then back it up with a specific outcome.
            </p>
          </>
        )}
      </div>
      {report && (
        <div className="jobbox">
          <h2>Recruiter concerns</h2>
          <ul>
            {report.concerns.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
          <h3>Interview preparation</h3>
          <ol>
            {report.interview.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
