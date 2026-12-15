import { useState, useEffect } from "react";
import type { Doc } from "./model";
import { type Measure } from "./Review";

import { report } from "./contract";
import { check, input, reviewText } from "./tailor";
import { filename } from "./layout";
export async function call(mode: string, data: unknown) {
  const res = await fetch("/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, input: data }),
  });
  if (res.status === 400)
    throw Error(
      "Input too large or invalid. Shorten your source or job description.",
    );
  const json = await res.json();
  if (!res.ok) throw Error(json.error || "AI request failed.");
  return json;
}
export function Coach({
  d,
  master,
  m,
  set,
}: {
  d: Doc;
  master?: Doc;
  m: Measure;
  set: (patch: Partial<Doc>) => void;
}) {
  const [status, config] = useState<{ enabled: boolean; model: string }>(),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [confirmSource, verify] = useState(false);

  const sync = () =>
    fetch("/ai-status")
      .then((r) => r.json())
      .then(config)
      .catch(() => fail("Restart Monisha job tracker to load AI settings."));
  useEffect(() => {
    void sync();
  }, []);
  const source = master || d;
  const reason =
    check(source) ||
    check(d) ||
    (!d.job.trim() || !d.target.trim()
      ? "Add a target title and job description."
      : "");
  const snapshot = rSource(d);
  const ready = status?.enabled && !reason && confirmSource;
  const r = d.review || {};
  async function run() {
    if (!ready || busy) return;
    fail("");
    try {
      const initial = input(d, source, m);
      if (!master && snapshot)
        initial.sources = [
          ...snapshot,
          ...initial.sources.filter((x) => x.id.startsWith("verified.")),
        ];
      wait("Checking the career story…");
      const data = initial;
      const review = report.parse(await call("review", data));
      const notes = {
        ...reviewText(review, data),
        aiSource: JSON.stringify(
          data.sources.filter((s) => !s.id.startsWith("verified.")),
        ),
      };
      set({ review: { ...r, ...notes, reviewError: "" } });
      verify(false);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Review failed. No edits made.");
    } finally {
      wait("");
    }
  }
  return (
    <section className="coach">
      {busy && <div className="busy">{busy}</div>}
      <b>AI experience review</b>
      <p>
        {status?.enabled
          ? "Key configured · " + status.model
          : "Add OPENAI_API_KEY to .env/secrets, then refresh the connection."}
      </p>
      {!status?.enabled && (
        <button className="link" onClick={sync}>
          Refresh connection
        </button>
      )}
      <p aria-live="polite">
        <b>
          {reason ||
            (!status?.enabled
              ? "Waiting for API configuration."
              : !confirmSource
                ? "Confirm your source below to enable both buttons."
                : "Ready to review or tailor.")}
        </b>
      </p>
      <label>
        <input
          type="checkbox"
          checked={confirmSource}
          onChange={(e) => verify(e.target.checked)}
        />
        I verified{" "}
        {master
          ? "the master resume"
          : snapshot
            ? "the saved source facts"
            : "this resume as my source"}{" "}
        and the additional facts.
      </label>
      {snapshot && !master && (
        <details>
          <summary>Saved source facts</summary>
          <article>
            {snapshot.map((s) => s.id + " · " + s.text).join("\n")}
          </article>
        </details>
      )}
      <p>
        Running this sends resume sections, verified notes, job information and
        layout measurements to OpenAI. Contact fields are excluded. Remove
        confidential details from free text. API charges apply.
      </p>
      <button disabled={!ready} onClick={() => run()}>
        Review current version · 1 call
      </button>
      {error && <p role="alert">{error}</p>}
      {r.aiReport && (
        <>
          <h3>
            {r.aiStale
              ? "Previous review · edits pending"
              : "AI assessment · " + r.aiScore + "/100"}
          </h3>
          <p>
            Custom rubric estimate. Confirm the sources before using any claim.
            The tailored copy is an editable draft.
          </p>
          {r.aiReport.split("\n### ").map((part, i) => {
            const [title, ...body] = part.split("\n");
            return (
              <details key={i} open={i === 0}>
                <summary>{title}</summary>
                <article>{body.join("\n")}</article>
              </details>
            );
          })}
          <button
            className="link"
            onClick={() => {
              const a = document.createElement("a");
              a.download = filename(d) + "_AI_review.txt";
              a.href = URL.createObjectURL(
                new Blob([r.aiStale ? "Previous version\n" : "", r.aiReport]),
              );
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 5000);
            }}
          >
            Download AI report
          </button>
        </>
      )}
    </section>
  );
}

function rSource(d: Doc): ReturnType<typeof input>["sources"] | null {
  try {
    const rows = JSON.parse(d.review?.aiSource || "null");
    return Array.isArray(rows) &&
      rows.every(
        (x) => typeof x?.id === "string" && typeof x?.text === "string",
      )
      ? rows
      : null;
  } catch {
    return null;
  }
}
