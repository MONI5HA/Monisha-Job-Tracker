import { Scan } from "./Scan";
import { facts } from "./jobs";
import { useState, useRef } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  Plus,
  Sparkles,
  Upload,
  ArrowLeft,
} from "lucide-react";
import { type Doc, fresh, themes } from "./model";
import type { Job } from "./jobs";
import { draft, report } from "./contract";
import { check, input, reviewText } from "./tailor";
import { call } from "./Coach";
import { onePage } from "./fit";
import { Paper } from "./Paper";
import type { Measure } from "./Review";
import "./builder.css";

export function Builder({
  docs,
  seed,
  create,
  open,
  upload,
  initial,
}: {
  docs: Doc[];
  seed?: Job;
  initial?: string;
  create: (d: Doc) => void;
  open: (d: Doc) => void;
  upload: () => void;
}) {
  const masters = docs.filter((d) => d.master);
  const [id, choose] = useState(initial || masters[0]?.id || docs[0]?.id || ""),
    [scan, scanned] = useState(false),
    [company, companySet] = useState(seed?.company || ""),
    [title, titleSet] = useState(seed?.role || ""),
    [job, jobSet] = useState(seed?.description || ""),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [probe, render] = useState<Doc>();
  const measured = useRef<(m: Measure) => void>(() => {});
  const master = docs.find((x) => x.id === id);
  const issue = master ? check(master) : "";
  async function build() {
    if (!master || !job.trim() || busy || issue) return;
    fail("");
    const source = {
      ...master,
      masterId: master.id,
      applicationId: seed?.id || "",
      company: company.trim(),
      target: title.trim() || master.role,
      market: seed?.location || master.market,
      job: job.trim(),
      length: "1",
      review: {},
      theme: master.theme >= 6 ? master.theme : 6,
    };
    try {
      wait("Reading the job and selecting your strongest evidence…");
      const measure = (doc: Doc) =>
        new Promise<Measure>((resolve) => {
          measured.current = resolve;
          render(doc);
        });
      const original = input(source, master, await measure(source));
      const proposed = draft.parse(await call("draft", original));
      wait("Fitting the draft to one page…");
      const { doc, metrics, output, omitted } = await onePage(
        source,
        proposed,
        measure,
      );
      const final = input(doc, master, metrics);
      final.sources = original.sources;
      wait("Reviewing the finished page and career story…");
      const notes: Record<string, string> = {
        aiSource: JSON.stringify(
          original.sources.filter((s) => !s.id.startsWith("verified.")),
        ),
        omitted: omitted.join("\n"),
      };
      try {
        const reviewed = report.parse(await call("review", final));
        Object.assign(notes, reviewText(reviewed, final, output));
      } catch (e) {
        notes.reviewError =
          "Draft saved. Final review incomplete. " +
          (e instanceof Error ? e.message : "Run Review again.");
      }
      create({ ...doc, review: notes });
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not build this resume.");
    } finally {
      wait("");
      render(undefined);
    }
  }
  return (
    <section className="builder">
      {probe && (
        <div className="proof">
          <Paper d={probe} onMeasure={measured.current} />
        </div>
      )}
      {busy && (
        <div className="busy">
          <Sparkles />
          {busy}
        </div>
      )}
      <small>RESUME BUILDER</small>
      <h1>Scan your resume</h1>
      <p>Compare your resume with a posting, then tailor a one-page copy.</p>
      <div className="buildgrid scanpair">
        <div className="brief">
          <label>
            1 · Your resume
            <select
              value={id}
              onChange={(e) => {
                choose(e.target.value);
                fail("");
                scanned(false);
              }}
            >
              <option value="">Select a saved resume</option>
              {[...masters, ...docs.filter((x) => !x.master)].map((x) => (
                <option key={x.id} value={x.id}>
                  {x.master ? "Master" : "Draft"} · {x.title}
                </option>
              ))}
            </select>
          </label>
          <div className="resumeExtract">
            {master
              ? [master.role, ...facts(master).map((x) => x.text)].join("\n")
              : "Import your resume or create a master to begin."}
          </div>
          <div className="row">
            <button onClick={upload}>
              <Upload />
              Import master
            </button>
            <button
              onClick={() =>
                create({
                  ...fresh(),
                  title: "New master resume",
                  master: true,
                  length: "Auto",
                })
              }
            >
              <Plus />
              New master
            </button>
            {master && <button onClick={() => open(master)}>Edit</button>}
          </div>
        </div>
        <div className="brief">
          <h3>2 · Target job</h3>
          <div className="pair">
            <label>
              Company
              <input
                value={company}
                placeholder="Company name"
                onChange={(e) => companySet(e.target.value)}
              />
            </label>
            <label>
              Job title
              <input
                value={title}
                placeholder={master?.role || "Optional"}
                onChange={(e) => titleSet(e.target.value)}
              />
            </label>
          </div>
          <label>
            Job description
            <textarea
              value={job}
              rows={8}
              placeholder="Paste the responsibilities and qualifications here…"
              onChange={(e) => {
                jobSet(e.target.value);
                scanned(false);
              }}
            />
          </label>
          <button
            className="primary"
            disabled={!master || !job.trim()}
            onClick={() => {
              scanned(true);
              requestAnimationFrame(() =>
                document
                  .getElementById("scanResults")
                  ?.scrollIntoView({ behavior: "smooth" }),
              );
            }}
          >
            Scan resume · Free local check
          </button>
        </div>
      </div>
      <div className="brief" id="scanResults">
        {master?.master ? (
          <>
            <button
              className="primary"
              disabled={!job.trim() || !!busy || !!issue}
              onClick={build}
            >
              <Sparkles />
              Build one-page resume
            </button>
            <p>
              Three paid OpenAI calls for writing, revision and review. Sends
              the selected master’s sections, verified facts and job details.
            </p>
            {issue && <p role="alert">{issue}</p>}
          </>
        ) : (
          <p>
            Choose a master to build a new copy. Saved drafts can be scanned and
            edited.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {scan && master && (
          <Scan
            key={id}
            d={{ ...master, job, company, target: title }}
            master={masters.find((x) => x.id === master.masterId)}
          />
        )}
      </div>
    </section>
  );
}

export function Correction({
  item,
  apply,
}: {
  item: Doc["sections"][number]["items"][number];
  apply: (text: string, addition: string) => void;
}) {
  const [instruction, set] = useState(""),
    [extra, add] = useState(""),
    [proposal, preview] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const [version, snapshot] = useState("");
  const current = JSON.stringify([item, instruction, extra]);
  async function correct() {
    wait(true);
    fail("");
    preview("");
    try {
      const result = await call("experience", {
        employer: item.org,
        title: item.title,
        bullets: item.text,
        instruction,
        additional: extra,
      });
      snapshot(current);
      preview(result.text);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not revise these bullets.");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="correction">
      <summary>
        <Sparkles />
        Improve {item.org || "this experience"}
      </summary>
      <label>
        What should change?
        <textarea
          rows={2}
          value={instruction}
          placeholder="Make my API work clearer and shorten the last bullet."
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <label>
        Verified additions
        <textarea
          rows={2}
          value={extra}
          placeholder="Add facts or metrics you can verify."
          onChange={(e) => add(e.target.value)}
        />
      </label>
      <p>
        One paid AI call uses just this employer, role, bullets and your edits.
      </p>
      <button
        className="primary"
        disabled={
          busy || !item.org.trim() || !(instruction.trim() || extra.trim())
        }
        onClick={correct}
      >
        {busy ? "Revising…" : "Preview correction"}
      </button>
      {error && <p role="alert">{error}</p>}
      {proposal && version === current && (
        <>
          <h4>Proposed bullets</h4>
          <ul>
            {proposal.split("\n").map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
          <button
            className="primary"
            onClick={() => {
              apply(proposal, extra.trim());
              set("");
              add("");
              preview("");
            }}
          >
            Apply to this role
          </button>
          <button onClick={() => preview("")}>Discard</button>
        </>
      )}
    </details>
  );
}
