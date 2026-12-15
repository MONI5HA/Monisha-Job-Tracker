import { metricCount } from "./metrics";
import { Builder, Correction } from "./Builder";
import { applicationFor, type Job } from "./jobs";
import { verifyPDF } from "./visual";
import { Tracker } from "./Tracker";
import { BriefcaseBusiness, Sparkles } from "lucide-react";
import { Scan } from "./Scan";
import { Review, audit, resetReview, type Measure } from "./Review";
import { filename } from "./layout";
import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  FileText,
  LayoutGrid,
  ScanSearch,
  Plus,
  Upload,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
  Trash2,
  Copy,
  Download,
  HardDrive,
  Palette,
  GripVertical,
  X,
  Search,
  PenLine,
  ChevronDown,
  FileJson,
  Eye,
  Target,
  Undo2,
  Redo2,
} from "lucide-react";
import {
  themes,
  colors,
  fields,
  entry,
  section,
  fresh,
  demo,
  analyze,
  type Doc,
} from "./model";
import { Paper } from "./Paper";
import { Art } from "./Art";
import "./style.css";
const printId = location.hash.split("/")[1];
const api = async (path: string, data?: unknown) => {
  const r = await fetch(
    "/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  if (!r.ok)
    throw Error(
      "Local server error. Check that Monisha job tracker is running.",
    );
  return r;
};
const download = (b: Blob, title: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b);
  a.download = title;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
const logo = (
  <div className="logo">
    <i>
      <svg viewBox="0 0 32 32">
        <path
          fill="white"
          d="M5 26V6H10L16 16L22 6H27V26H22V15L16 24L10 15V26Z"
        />
      </svg>
    </i>
    <span>
      Monisha <span>job tracker</span>
    </span>
  </div>
);
const samples = [6, 7, 8, 5, 0, 1, 2, 3, 4].map((i) => demo(i));
for (const sample of samples.slice(0, 4)) {
  sample.sections = [
    sample.sections[0],
    sample.sections[3],
    sample.sections[1],
    sample.sections[2],
  ];
  sample.sections[0].label = "Professional Summary";
  sample.sections[1].label = "Technical Skills";
  sample.sections[1].items[0].text =
    "Languages: TypeScript, Python, SQL\nCloud: AWS, Docker\nDatabases: PostgreSQL";
  sample.sections[2].label = "Work Experience";
}

function ReviewPanel({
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
  return (
    <>
      <h2>Resume scan</h2>
      <details open={!d.job.trim()}>
        <summary>
          Job details · {d.company} {d.target}
        </summary>
        <div className="pair">
          <label>
            Company
            <input
              value={d.company}
              onChange={(e) => set({ company: e.target.value })}
            />
          </label>
          <label>
            Target title
            <input
              value={d.target}
              onChange={(e) => set({ target: e.target.value })}
            />
          </label>
        </div>
        <label>
          Job description
          <textarea
            rows={5}
            value={d.job}
            onChange={(e) => set({ job: e.target.value })}
          />
        </label>
        {d.target.trim() && d.target !== d.role && (
          <button className="link" onClick={() => set({ role: d.target })}>
            Use target title as headline
          </button>
        )}
      </details>
      <Scan key={d.id} d={d} master={master} />
      {d.review?.aiFlags && !d.review.aiStale && (
        <p className="warn" style={{ whiteSpace: "pre-line" }}>
          {d.review.aiFlags}
        </p>
      )}
    </>
  );
}
function VisualCheck({ m, pdf }: { m: Measure; pdf: string }) {
  const checks = m.checks || [];
  const count = checks.filter((c) => c.issue).length;
  return (
    <details className="quality">
      <summary>
        Visual quality ·{" "}
        {count ? count + " to review" : checks.length + " checks passed"}{" "}
        <ChevronDown />
      </summary>
      {m.coverage?.map((v, i) => (
        <p key={i}>
          Page {i + 1} · {v}% of printable height
          <progress value={v} max={100} />
        </p>
      ))}
      {checks.map((c) => (
        <div key={c.label} className="check">
          {c.issue ? <Target color="#b65b19" /> : <Check color="#148260" />}
          <div>
            {c.label}
            {c.issue && <p>{c.issue}</p>}
          </div>
        </div>
      ))}
      <p>{pdf || "Selectable text is checked when you download a PDF."}</p>
    </details>
  );
}
function App({ initial }: { initial: Doc[] }) {
  const [proof, proofStatus] = useState<{ doc: Doc; message: string }>();
  const [m, measure] = useState<Measure>({
    pages: 1,
    lines: [],
    overflow: false,
  });
  const [docs, update] = useState(initial),
    [id, select] = useState(""),
    [tab, go] = useState(0),
    [panel, show] = useState(0),
    [query, search] = useState(""),
    [status, saved] = useState("Saved locally"),
    [busy, wait] = useState(""),
    [zoom, scale] = useState(1);
  const file = useRef<HTMLInputElement>(null),
    queue = useRef(Promise.resolve()),
    drag = useRef(-1),
    undo = useRef<Doc[]>([]),
    redo = useRef<Doc[]>([]);
  const d = docs.find((x) => x.id === id)!;
  const master = docs.find((x) => x.id === d?.masterId);
  const [seed, seedJob] = useState<Job>();
  const [selectedMaster, pick] = useState("");
  const importMaster = useRef(false);
  function startBuilder(job?: Job, source = "") {
    seedJob(job);
    pick(source);
    select("");
    go(2);
    window.scrollTo(0, 0);
  }

  const put = (x: Doc) => {
    x = { ...x, modified: Date.now() };
    update((prev) => [x, ...prev.filter((y) => y.id !== x.id)]);
    saved("Saving…");
    const task = (queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        await api("save", x);
      }));
    task.then(
      () => {
        if (queue.current === task) saved("Saved locally");
      },
      () => saved("Save failed · Retry"),
    );
  };
  const open = (x: Doc, p = 0) => {
    undo.current = [];
    redo.current = [];
    select(x.id);
    show(p);
    scale(1);
    window.scrollTo(0, 0);
  };
  const create = (x: Doc, p = 0) => {
    put(x);
    open(x, p);
  };
  const change = (patch: Partial<Doc>) => {
    undo.current = [...undo.current.slice(-79), d];
    redo.current = [];
    put({
      ...d,
      ...patch,
      review: patch.review ?? resetReview(d.review || {}),
    });
  };
  const edit = (fn: (s: Doc["sections"]) => void) => {
    const s = structuredClone(d.sections);
    fn(s);
    change({ sections: s });
  };
  const move = (a: number, b: number) =>
    edit((s) => s.splice(b, 0, s.splice(a, 1)[0]));
  const run = async (label: string, fn: () => Promise<void>) => {
    wait(label);
    try {
      await fn();
    } catch (e) {
      alert(String(e));
    } finally {
      wait("");
    }
  };
  const importFile = async (f: File) =>
    run("Importing…", async () => {
      const { parse } = await import("./import");
      const { d, upload } = await parse(f);
      await api("upload", upload);
      create(importMaster.current ? { ...d, master: true, length: "Auto" } : d);
      importMaster.current = false;
      if (upload.ext !== "json")
        alert(
          "Text imported. Review the contact details, section breaks and job entries before exporting.",
        );
    });
  const markApplied = async () => {
    if (m.overflow || (d.masterId && m.pages !== 1)) {
      alert(
        "Fit your final copy onto one page before recording the application.",
      );
      return;
    }
    const company =
      d.company.trim() || prompt("Company you applied to")?.trim();
    if (!company) return;
    const role =
      d.target.trim() || d.role.trim() || prompt("Job title")?.trim();
    if (!role) return;
    await run("Recording application…", async () => {
      await queue.current;
      const jobs: Job[] = await (await api("applications")).json();
      const similar = jobs.find(
        (j) =>
          j.company.trim().toLowerCase() === company.toLowerCase() &&
          j.role.trim().toLowerCase() === role.toLowerCase(),
      );
      const exact = jobs.find(
        (j) =>
          j.resume === d.id ||
          j.id === d.applicationId ||
          j.submitted?.id === d.id,
      );
      let linked = exact;
      if (
        !linked &&
        similar &&
        confirm(
          "An application for " +
            company +
            " · " +
            role +
            " already exists. Use the existing tracker entry?",
        )
      )
        linked = similar;
      if (linked?.submitted && linked.submitted.id !== d.id) {
        if (
          !confirm(
            "Another resume is already recorded for this application. Keep it and create a separate application?",
          )
        )
          return;
        linked = undefined;
      }
      const final = {
        ...d,
        company,
        target: role,
        applicationId:
          linked?.id ||
          (jobs.some((j) => j.id === d.id) ? crypto.randomUUID() : d.id),
      };
      const job = applicationFor(final, jobs);
      if (job !== linked) await api("applications/save", job);
      put(final);
      await queue.current;
      select("");
      go(3);
      search("");
      window.scrollTo(0, 0);
    });
  };
  const ready = () => {
    if (!d.master && d.masterId && m.pages !== 1) {
      alert(
        "Your edits now span more than one page. Shorten a bullet or remove an optional entry to download a one-page resume.",
      );
      return false;
    }

    const notes = audit(d, m).warnings;
    if (d.review?.reviewError) notes.unshift(d.review.reviewError);
    notes.push(...(m.checks || []).map((c) => c.issue).filter(Boolean));
    if (d.review?.aiStale)
      notes.unshift(
        "The AI review predates your edits. Recheck the career story.",
      );
    else if (d.review?.aiFlags) notes.unshift(d.review.aiFlags);
    if (d.master && m.pages > 2) {
      alert("Shorten your master to two pages before exporting.");
      return false;
    }
    if (m.overflow) {
      alert(
        "Content may be clipped. Shorten the oversized entry before export.",
      );
      return false;
    }
    if (
      m.pages > 2 &&
      !confirm(
        "This resume exceeds two pages. Explicitly allow " +
          m.pages +
          " pages?",
      )
    )
      return false;
    return confirm(
      [
        ...notes,
        "",
        "Confirm that the titles, dates, achievements and metrics are accurate. Export this version?",
      ].join("\n"),
    );
  };
  const exportWord = async () => {
    if (ready())
      await run("Creating Word document…", async () => {
        const { word } = await import("./word");
        download(await word(d, m.fit), filename(d) + ".docx");
      });
  };
  const exportPdf = () =>
    ready() &&
    run("Preparing PDF…", async () => {
      await queue.current;
      try {
        const file = await (await api("pdf", { id })).blob();
        const issue = await verifyPDF(file, d, m.pages).catch(
          () => "PDF text check unavailable. Review the file manually.",
        );
        proofStatus({
          doc: d,
          message:
            issue || "PDF verified · page count and selectable text match.",
        });
        if (issue && !confirm(issue + " Download anyway?")) return;
        download(file, filename(d) + ".pdf");
      } catch {
        wait("");
        setTimeout(() => {
          alert(
            "Automatic export is unavailable. Choose Save as PDF in the print dialog, with headers and footers off. Save a copy in db/exports if desired.",
          );
          window.print();
        }, 100);
      }
    });
  const remove = async (x: Doc) => {
    if (
      confirm(
        "Delete “" + x.title + "”? Saved uploads and exports will remain.",
      )
    )
      await run("Deleting…", async () => {
        await queue.current;
        await api("delete", x);
        update((prev) => prev.filter((y) => y.id !== x.id));
      });
  };
  const list = docs.filter((x) =>
    (x.title + " " + x.name + " " + x.role)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const gallery = (
    <div className="grid">
      {samples.slice(0, tab === 0 ? 3 : samples.length).map((x, i) => (
        <button key={i} className="card" onClick={() => create(fresh(x.theme))}>
          <div className="thumb">
            <Paper mini d={x} />
          </div>
          <footer>
            {themes[x.theme]}
            <ArrowRight />
          </footer>
        </button>
      ))}
    </div>
  );
  return (
    <>
      {busy && <div className="busy">{busy}</div>}
      {!d ? (
        <div className="home">
          <aside>
            {logo}
            <small>WORKSPACE</small>
            {[
              "My resumes",
              "Templates",
              "Resume Builder",
              "Applications",
              "Job analyzer",
            ].map((t, i) => (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  if (i === 2) startBuilder();
                  else go(i);
                  search("");
                }}
              >
                {
                  [
                    <FileText />,
                    <LayoutGrid />,
                    <ScanSearch />,
                    <BriefcaseBusiness />,
                    <Sparkles />,
                  ][i]
                }
                {t}
              </button>
            ))}
            <div className="local">
              <HardDrive />
              <div>
                Local storage<p>On this Mac</p>
              </div>
            </div>
          </aside>
          <main>
            <input
              hidden
              ref={file}
              type="file"
              accept=".pdf,.docx,.txt,.json"
              onChange={(e) => {
                if (e.target.files?.[0]) importFile(e.target.files[0]);
                e.target.value = "";
              }}
            />
            {tab === 2 ? (
              <Builder
                docs={docs}
                initial={selectedMaster}
                seed={seed}
                create={(x) => create(x)}
                open={(x) => open(x)}
                upload={() => {
                  importMaster.current = true;
                  file.current?.click();
                }}
              />
            ) : tab >= 3 ? (
              <Tracker
                key={tab}
                docs={docs}
                build={(job, source) => startBuilder(job, source)}
                analyzer={tab === 4}
                back={() => go(3)}
              />
            ) : (
              <>
                {tab === 0 ? (
                  <section className="hero">
                    <Art />
                    <div>
                      <h1>Build your next resume.</h1>
                      <p>
                        Choose a master, paste a job description and build a
                        one-page resume.
                      </p>
                      <div className="row">
                        <button
                          className="primary"
                          onClick={() => startBuilder()}
                        >
                          <Sparkles />
                          Start Resume Builder
                        </button>
                        <button
                          onClick={() => {
                            importMaster.current = false;
                            file.current?.click();
                          }}
                        >
                          <Upload />
                          Import resume
                        </button>
                      </div>
                    </div>
                    <button className="link" onClick={() => create(fresh())}>
                      <Plus />
                      Start blank
                    </button>
                  </section>
                ) : (
                  <>
                    <h1>Templates</h1>
                    <p>
                      Choose a style to start a blank resume. You can change it
                      anytime.
                    </p>
                  </>
                )}
                {tab !== 1 && docs.length > 0 && (
                  <>
                    <div className="bar">
                      <h2>
                        My resumes <small>{docs.length}</small>
                      </h2>
                      <label className="search">
                        <Search />
                        <input
                          placeholder="Search resumes"
                          value={query}
                          onChange={(e) => search(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="grid">
                      {list.map((x) => (
                        <div className="card" key={x.id}>
                          <button className="thumb" onClick={() => open(x)}>
                            <Paper mini d={x} />
                          </button>
                          <footer>
                            <button onClick={() => open(x)}>
                              <div className="truncate">
                                {x.master ? "Master · " : ""}
                                {x.title || "Untitled"}
                                <p>
                                  {new Date(x.modified).toLocaleDateString()} ·{" "}
                                  {themes[x.theme]}
                                </p>
                              </div>
                            </button>
                            <button
                              title="Duplicate"
                              onClick={() =>
                                put({
                                  ...x,
                                  id: crypto.randomUUID(),
                                  master: false,
                                  applicationId: "",
                                  title: x.title + " copy",
                                })
                              }
                            >
                              <Copy />
                            </button>
                            <button title="Delete" onClick={() => remove(x)}>
                              <Trash2 />
                            </button>
                          </footer>
                        </div>
                      ))}
                    </div>
                    {!list.length && <p>No matching resumes.</p>}
                  </>
                )}
                {tab === 0 && (
                  <div className="bar">
                    <h2>Start with a template</h2>
                    <button className="link" onClick={() => go(1)}>
                      View all templates <ArrowRight />
                    </button>
                  </div>
                )}
                {gallery}
              </>
            )}
          </main>
        </div>
      ) : (
        <div className="studio">
          <nav>
            <button
              title="Back to dashboard"
              onClick={() => {
                select("");
                go(tab >= 3 ? 3 : 0);
                search("");
              }}
            >
              <ArrowLeft />
            </button>
            <input
              aria-label="Resume title"
              value={d.title}
              onChange={(e) => change({ title: e.target.value })}
            />
            <PenLine />
            <span onClick={() => status.includes("Retry") && put(d)}>
              {status}
            </span>
            <button
              title="Undo"
              disabled={!undo.current.length}
              onClick={() => {
                redo.current.push(d);
                put(undo.current.pop()!);
              }}
            >
              <Undo2 />
            </button>
            <button
              title="Redo"
              disabled={!redo.current.length}
              onClick={() => {
                undo.current.push(d);
                put(redo.current.pop()!);
              }}
            >
              <Redo2 />
            </button>
            <button
              title="Download JSON backup"
              onClick={() =>
                download(
                  new Blob([JSON.stringify(d, null, 2)]),
                  d.title + ".json",
                )
              }
            >
              <FileJson />
            </button>
            {!d.master && (
              <button className="applyJob" onClick={markApplied}>
                <Check />
                Job applied
              </button>
            )}
            <button className="primary" onClick={exportPdf}>
              <Download />
              Download PDF
            </button>
          </nav>
          <div className={"editor panel" + panel}>
            <div className="controls">
              <div className="tabs">
                {["Content", "Design", "Review", "Preview"].map((t, i) => (
                  <button
                    key={t}
                    onClick={() => show(i)}
                    className={panel === i ? "active" : ""}
                  >
                    {[<FileText />, <Palette />, <ScanSearch />, <Eye />][i]}
                    {t}
                  </button>
                ))}
              </div>
              <div className="form" key={panel}>
                {panel !== 3 && (
                  <VisualCheck
                    m={m}
                    pdf={proof?.doc === d ? proof.message : ""}
                  />
                )}
                {panel === 0 ? (
                  <>
                    <div className="guide">
                      <b>
                        {themes[d.theme]} · {m.pages}{" "}
                        {m.pages === 1 ? "page" : "pages"}
                      </b>
                      <p>
                        {d.master
                          ? "Master resume · up to two pages. Build a separate copy for each job."
                          : d.masterId
                            ? "One-page application · " +
                              (master?.title || "Saved source")
                            : "Edit freely or save this as a reusable master."}
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!d.master}
                          onChange={(e) =>
                            change({
                              master: e.target.checked,
                              length: "Auto",
                              masterId: "",
                              applicationId: "",
                            })
                          }
                        />
                        Save as a master resume
                      </label>
                      {d.master && (
                        <button
                          className="primary"
                          onClick={() => startBuilder(undefined, d.id)}
                        >
                          Build from this master
                        </button>
                      )}
                      {d.review?.reviewError && (
                        <p className="warn">{d.review.reviewError}</p>
                      )}
                      {d.review?.aiFlags && !d.review.aiStale && (
                        <button className="link" onClick={() => show(2)}>
                          Review flagged claims →
                        </button>
                      )}
                      {d.review?.omitted && (
                        <details>
                          <summary>Left out to fit one page</summary>
                          <p style={{ whiteSpace: "pre-line" }}>
                            {d.review.omitted}
                          </p>
                        </details>
                      )}
                      <button className="link" onClick={exportWord}>
                        Download editable Word
                      </button>
                    </div>
                    <details open>
                      <summary>
                        Personal details <ChevronDown />
                      </summary>
                      <div className="pair">
                        {(Object.keys(fields) as (keyof typeof fields)[]).map(
                          (k) => (
                            <label key={k}>
                              {fields[k]}
                              <input
                                value={d[k] ?? ""}
                                onChange={(e) =>
                                  change({ [k]: e.target.value })
                                }
                              />
                            </label>
                          ),
                        )}
                      </div>
                    </details>
                    {d.sections.map((s, i) => (
                      <details
                        key={i}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          if (drag.current >= 0) {
                            e.preventDefault();
                            move(drag.current, i);
                            drag.current = -1;
                          }
                        }}
                      >
                        <summary>
                          <span
                            draggable
                            onDragStart={() => (drag.current = i)}
                            onDragEnd={() => (drag.current = -1)}
                          >
                            <GripVertical />
                          </span>
                          {s.label || "Section"}
                          <ChevronDown />
                        </summary>
                        <div className="row">
                          <input
                            aria-label="Section name"
                            value={s.label}
                            onChange={(e) =>
                              edit((a) => (a[i].label = e.target.value))
                            }
                          />
                          <button
                            title="Move up"
                            disabled={!i}
                            onClick={() => move(i, i - 1)}
                          >
                            <ArrowUp />
                          </button>
                          <button
                            title="Move down"
                            disabled={i === d.sections.length - 1}
                            onClick={() => move(i, i + 1)}
                          >
                            <ArrowDown />
                          </button>
                          <button
                            title="Remove section"
                            onClick={() => edit((a) => a.splice(i, 1))}
                          >
                            <Trash2 />
                          </button>
                        </div>
                        {/education/i.test(s.label) && (
                          <label>
                            <input
                              type="checkbox"
                              checked={!!d.educationDates}
                              onChange={(e) =>
                                change({ educationDates: e.target.checked })
                              }
                            />
                            Show dates if required by employer
                          </label>
                        )}
                        {/experience/i.test(s.label) && (
                          <p>
                            One OLG entry, then Cognizant. Keep each official
                            title tied to its actual dates. Aim for 18–25 words
                            and one or two lines per bullet.
                          </p>
                        )}
                        {/summary/i.test(s.label) && (
                          <p>
                            40–65 words. Lead with your specialty and evidence
                            of impact. The summary prints as one paragraph.
                          </p>
                        )}
                        {/skills/i.test(s.label) && (
                          <p>
                            Use 5–8 relevant categories. Type one per line, like
                            Languages: Java, SQL. Category labels appear in
                            bold.
                          </p>
                        )}
                        {s.items.map((x, j) => (
                          <div className="item" key={j}>
                            {/experience/i.test(s.label) && (
                              <b>
                                {["OLG · current role", "Cognizant"][j] ||
                                  "Additional entry"}
                              </b>
                            )}
                            {!/^(professional summary|technical skills|summary|skills|profile)$/i.test(
                              s.label,
                            ) &&
                              (
                                [
                                  "title",
                                  "org",
                                  "location",
                                  "dates",
                                  "url",
                                ] as const
                              )
                                .filter((k) =>
                                  k === "url"
                                    ? /projects|certifications/i.test(s.label)
                                    : k === "location"
                                      ? !/projects/i.test(s.label)
                                      : true,
                                )
                                .map((k) => (
                                  <label key={k}>
                                    {
                                      {
                                        title: /project/i.test(s.label)
                                          ? "Project name"
                                          : "Official title or degree",
                                        org: /project/i.test(s.label)
                                          ? "Technology stack"
                                          : "Organization",
                                        location: "Location",
                                        dates: "Dates · MMM YYYY – Present",
                                        url: "Project or credential URL",
                                      }[k]
                                    }
                                    <input
                                      value={x[k] ?? ""}
                                      onChange={(e) =>
                                        edit(
                                          (a) =>
                                            (a[i].items[j][k] = e.target.value),
                                        )
                                      }
                                    />
                                  </label>
                                ))}
                            <p>Use **bold** for short highlights.</p>
                            <textarea
                              rows={5}
                              aria-label={s.label + " description"}
                              placeholder={
                                /experience|projects/i.test(s.label)
                                  ? "One achievement per line"
                                  : "Write here…"
                              }
                              value={x.text}
                              onChange={(e) =>
                                edit(
                                  (a) => (a[i].items[j].text = e.target.value),
                                )
                              }
                            />
                            {/experience|employment/i.test(s.label) &&
                              !d.master &&
                              metricCount(x.text) > 1 && (
                                <p role="alert">
                                  Multiple possible metrics detected. Keep only
                                  the strongest verified result for this
                                  employer.
                                </p>
                              )}
                            {/experience|employment/i.test(s.label) && (
                              <Correction
                                key={x.org + j}
                                item={x}
                                apply={(text, extra) => {
                                  const sections = structuredClone(d.sections);
                                  sections[i].items[j].text = text;
                                  change({
                                    sections,
                                    verified: extra
                                      ? [d.verified, x.org + " — " + extra]
                                          .filter(Boolean)
                                          .join("\n")
                                      : d.verified,
                                  });
                                }}
                              />
                            )}
                            <div className="row">
                              {j > 0 && (
                                <button
                                  onClick={() =>
                                    edit((a) => {
                                      const v = a[i].items;
                                      v.splice(j - 1, 0, v.splice(j, 1)[0]);
                                    })
                                  }
                                >
                                  <ArrowUp />
                                  Move up
                                </button>
                              )}
                              <button
                                onClick={() =>
                                  edit((a) => a[i].items.splice(j, 1))
                                }
                              >
                                <X />
                                Remove
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          className="link"
                          onClick={() => edit((a) => a[i].items.push(entry()))}
                        >
                          <Plus />
                          Add entry
                        </button>
                      </details>
                    ))}
                    <button
                      className="link"
                      onClick={() =>
                        edit((a) => a.push(section("Custom section")))
                      }
                    >
                      <Plus />
                      Add section
                    </button>
                  </>
                ) : panel === 1 ? (
                  <>
                    <h2>Design</h2>
                    <label>
                      Template
                      <select
                        value={d.theme}
                        onChange={(e) =>
                          change({
                            theme: +e.target.value,
                            color: colors[+e.target.value],
                          })
                        }
                      >
                        {themes.map((t, i) => (
                          <option key={t} value={i}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                    {d.theme >= 5 ? (
                      <div className="guide">
                        Letter · Arial · {m.fit === 3 ? 10 : 10.5} pt body ·{" "}
                        {m.fit ? 0.5 : 0.65} inch margins. Adaptive typography
                        keeps every application consistent.
                      </div>
                    ) : (
                      <>
                        <label>
                          Typeface
                          <select
                            value={d.font}
                            onChange={(e) => change({ font: e.target.value })}
                          >
                            {["Default", "Inter", "Georgia", "Arial"].map(
                              (t) => (
                                <option key={t}>{t}</option>
                              ),
                            )}
                          </select>
                        </label>
                        <label>
                          Accent color
                          <input
                            type="color"
                            value={d.color}
                            onChange={(e) => change({ color: e.target.value })}
                          />
                        </label>
                        {(["size", "gap"] as const).map((k, i) => (
                          <label key={k}>
                            {i ? "Section spacing" : "Font size"} · {d[k]} px
                            <input
                              type="range"
                              min={i ? 8 : 12}
                              max={i ? 28 : 18}
                              value={d[k] ?? ""}
                              onChange={(e) => change({ [k]: +e.target.value })}
                            />
                          </label>
                        ))}
                      </>
                    )}{" "}
                  </>
                ) : panel === 2 ? (
                  <ReviewPanel master={master} d={d} set={change} m={m} />
                ) : null}
              </div>
            </div>
            <div className="preview">
              <div className="tools">
                <button onClick={() => scale(Math.max(0.6, zoom - 0.1))}>
                  −
                </button>
                {Math.round(zoom * 100)}% · {m.pages}{" "}
                {m.pages === 1 ? "page" : "pages"}
                <button onClick={() => scale(Math.min(2, zoom + 0.1))}>
                  +
                </button>
              </div>
              <Paper d={d} zoom={zoom} onMeasure={measure} />
              {!d.name &&
                !d.role &&
                !d.sections.some((s) =>
                  s.items.some((x) => Object.values(x).some(Boolean)),
                ) && <p className="hint">Your live preview will appear here</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
async function start() {
  const docs: Doc[] = await (await api("api")).json();
  await Promise.all([
    document.fonts.load("400 14px Inter"),
    document.fonts.load("400 40px Display"),
  ]);
  const root = createRoot(document.querySelector("#root")!);
  root.render(
    printId ? (
      <div className="print">
        <Paper d={docs.find((d) => d.id === printId)!} />
      </div>
    ) : (
      <App initial={docs.sort((a, b) => b.modified - a.modified)} />
    ),
  );
}
start().catch((e) => (document.body.textContent = String(e)));
