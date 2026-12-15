import { Tracker } from "./Tracker";
import { BriefcaseBusiness, Sparkles } from "lucide-react";
import { Coach } from "./Coach";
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
  if (!r.ok) throw Error("Local server error. Check that Monisha job tracker is running.");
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
    <span>Monisha <span>job tracker</span></span>
  </div>
);
const samples = [5, 0, 1, 2, 3, 4].map((i) => demo(i));
const sample = samples[0];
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

function Match({
  create,
  d,
  set,
  m,
  master,
}: {
  create: (x: Doc, p: number) => void;
  master?: Doc;
  d: Doc;
  m: Measure;
  set: (x: Partial<Doc>) => void;
}) {
  const { checks, hit, miss, score } = analyze(d);
  return (
    <>
      <h2>Job match</h2>
      <div className="pair">
        {(["company", "target", "market"] as const).map((k, i) => (
          <label key={k}>
            {["Company", "Target job title", "Target location"][i]}
            <input
              value={d[k] ?? ""}
              onChange={(e) => set({ [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Page target
          <select
            value={d.length}
            onChange={(e) => set({ length: e.target.value })}
          >
            <option>Auto</option>
            <option>1</option>
            <option>2</option>
          </select>
        </label>
      </div>
      <p>
        Paste a job description. Keyword checks run locally. AI review is
        optional.
      </p>
      <textarea
        rows={6}
        placeholder="Paste job description…"
        value={d.job}
        onChange={(e) => set({ job: e.target.value })}
      />
      <Coach key={d.id} d={d} master={master} set={set} m={m} create={create} />
      <Review master={master} d={d} set={set} m={m} />
      {score !== null && (
        <div className="report">
          <h2>{score}% keyword coverage</h2>
          <progress value={score} max={100} />
          <p>
            Exact matches among {hit.length + miss.length} unique terms after
            filtering common words. This is an estimate, not an employer’s ATS
            score.
          </p>
          <b>Missing · {miss.length}</b>
          <p>Only add terms that reflect your experience.</p>
          <div>
            {miss.map((w) => (
              <em key={w}>{w}</em>
            ))}
          </div>
          <h4>Present in text · {hit.length}</h4>
          {hit.map((w) => (
            <em className="good" key={w}>
              {w}
            </em>
          ))}
        </div>
      )}
      <h3>
        Resume checks · {checks.filter((c) => c[0]).length}/{checks.length}
      </h3>
      {checks.map(([ok, t]) => (
        <div className="check" key={t}>
          {ok ? <Check color="#169676" /> : <Target color="#cc782c" />}
          {t}
        </div>
      ))}
    </>
  );
}
function App({ initial }: { initial: Doc[] }) {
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
  const master = docs.find((x) => x.master);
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
      create(d);
      if (upload.ext !== "json")
        alert(
          "Text imported. Review the contact details, section breaks and job entries before exporting.",
        );
    });
  const ready = () => {
    const notes = audit(d, m).warnings;
    if (d.review?.aiStale)
      notes.unshift(
        "The AI review predates your edits. Recheck the career story.",
      );
    else if (d.review?.aiFlags) notes.unshift(d.review.aiFlags);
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
        download(await word(d), filename(d) + ".docx");
      });
  };
  const exportPdf = () =>
    ready() &&
    run("Preparing PDF…", async () => {
      await queue.current;
      try {
        download(await (await api("pdf", { id })).blob(), filename(d) + ".pdf");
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
      {samples.slice(0, tab === 0 ? 3 : 6).map((x, i) => (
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
              "Job match",
              "Applications",
              "Job analyzer",
            ].map((t, i) => (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => {
                  go(i);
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
            {tab >= 3 ? (
              <Tracker
                key={tab}
                docs={docs}
                create={create}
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
                      <p>Your ATS layout and writing guidelines are ready.</p>
                      <div className="row">
                        <button
                          className="primary"
                          onClick={() => create(fresh())}
                        >
                          <Plus />
                          New resume
                        </button>
                        <button onClick={() => file.current?.click()}>
                          <Upload />
                          Import resume
                        </button>
                      </div>
                    </div>
                    {master && (
                      <button
                        className="link"
                        onClick={() =>
                          create(
                            {
                              ...structuredClone(master),
                              ...{
                                id: crypto.randomUUID(),
                                master: false,
                                job: "",
                                target: "",
                                company: "",
                                review: {},
                                title: "Targeted resume",
                                theme: 5,
                                educationDates: false,
                              },
                            },
                            2,
                          )
                        }
                      >
                        Tailor a copy of {master.title} →
                      </button>
                    )}
                  </section>
                ) : (
                  <>
                    <h1>{tab === 1 ? "Templates" : "Job match"}</h1>
                    <p>
                      {tab === 1
                        ? "Choose a style to start a blank resume. You can change it anytime."
                        : "Choose a resume to compare with a job description."}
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
                          <button
                            className="thumb"
                            onClick={() => open(x, tab === 2 ? 2 : 0)}
                          >
                            <Paper mini d={x} />
                          </button>
                          <footer>
                            <button onClick={() => open(x, tab === 2 ? 2 : 0)}>
                              <div className="truncate">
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
                {tab === 2 && !docs.length && (
                  <button
                    className="primary"
                    onClick={() => file.current?.click()}
                  >
                    <Upload />
                    Import resume
                  </button>
                )}
                {tab === 0 && (
                  <div className="bar">
                    <h2>Start with a template</h2>
                    <button className="link" onClick={() => go(1)}>
                      View all templates <ArrowRight />
                    </button>
                  </div>
                )}
                {tab !== 2 && gallery}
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
            <button className="primary" onClick={exportPdf}>
              <Download />
              Download PDF
            </button>
          </nav>
          <div className={"editor panel" + panel}>
            <div className="controls">
              <div className="tabs">
                {["Content", "Design", "Job match", "Preview"].map((t, i) => (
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
                {panel === 0 ? (
                  <>
                    <div className="guide">
                      <b>
                        {d.theme === 5 ? "Monisha · ATS" : themes[d.theme]} ·{" "}
                        {m.pages} {m.pages === 1 ? "page" : "pages"}
                      </b>
                      <p>
                        Use verified facts only. Review the application in Job
                        match before exporting.
                      </p>
                      <label>
                        <input
                          type="checkbox"
                          checked={!!d.master}
                          disabled={!!master && master.id !== d.id}
                          onChange={(e) => change({ master: e.target.checked })}
                        />
                        Use as my master resume
                      </label>
                      <button className="link" onClick={exportWord}>
                        Download editable Word · ATS format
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
                            of impact. Each line becomes a bullet.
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
                                  "previous",
                                  "url",
                                ] as const
                              )
                                .filter((k) =>
                                  k === "previous"
                                    ? /experience/i.test(s.label) && j === 0
                                    : k === "url"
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
                                        previous:
                                          "Earlier OLG role and dates · include co-op",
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
                    {d.theme === 5 ? (
                      <div className="guide">
                        Letter · Arial · 10.5 pt body · 0.65 inch margins. Fixed
                        typography keeps every application consistent.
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
                  <Match
                    create={create}
                    master={master}
                    d={d}
                    set={change}
                    m={m}
                  />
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
