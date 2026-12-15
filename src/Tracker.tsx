import { useEffect, useState, useRef } from "react";
import {
  Plus,
  ArrowLeft,
  Search,
  Trash2,
  ArrowRight,
  BriefcaseBusiness,
  FileText,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import { blank, stages, moveJob, due, signature, type Job } from "./jobs";
import { fresh, type Doc } from "./model";
import { url } from "./layout";
import { Analysis } from "./Analysis";
import "./tracker.css";
export function Tracker({
  docs,
  create,
  analyzer,
  back,
}: {
  docs: Doc[];
  create: (x: Doc, p: number) => void;
  analyzer: boolean;
  back: () => void;
}) {
  const master = docs.find((d) => d.master);
  const [jobs, setJobs] = useState<Job[]>([]),
    [loaded, load] = useState(false),
    [error, fail] = useState(""),
    [active, select] = useState<Job | null>(() =>
      analyzer ? blank(master?.id) : null,
    ),
    [q, search] = useState(""),
    [filter, show] = useState("All"),
    [saving, status] = useState(""),
    [page, view] = useState(0);
  const queue = useRef(Promise.resolve()),
    drag = useRef(""),
    failed = useRef(new Map<string, { j: Job; remove: boolean }>());
  useEffect(() => {
    fetch("/applications")
      .then((r) => r.json())
      .then((data: Job[]) => {
        setJobs(data.sort((a, b) => b.updated - a.updated));
        load(true);
      })
      .catch(() => fail("Cannot load applications. Restart the local server."));
  }, []);
  const write = (j: Job, remove = false) => {
    const x = { ...j, updated: Date.now() };
    setJobs((prev) => [
      ...(remove ? [] : [x]),
      ...prev.filter((p) => p.id !== x.id),
    ]);
    status("Saving…");
    const t = (queue.current = queue.current
      .then(async () => {
        const r = await fetch("/applications/" + (remove ? "delete" : "save"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(x),
        });
        if (!r.ok) throw Error();
        failed.current.delete(j.id);
        if (!failed.current.size) fail("");
      })
      .catch(() => {
        failed.current.set(j.id, { j, remove });
        fail(
          "Could not save changes to " +
            (j.company || j.role || "this job") +
            ". Check the local server and retry.",
        );
      }));
    t.then(() => {
      if (queue.current === t)
        status(failed.current.size ? "Save failed" : "Saved locally");
    });
  };
  const save = (j: Job) => {
    select(j);
    write(j);
  };
  const update = (patch: Partial<Job>) => {
    if (active) save({ ...active, ...patch });
  };
  const open = (j: Job | null) => {
    select(j);
    view(0);
    window.scrollTo(0, 0);
  };
  const visible = jobs.filter(
    (j) =>
      [j.company, j.role, j.location, j.notes]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()) &&
      (filter === "All" ||
        (filter === "History"
          ? !!j.applied
          : filter === "Due"
            ? due(j)
            : j.status === filter)),
  );
  const j = active,
    d = docs.find((x) => x.id === j?.resume);
  const heading = (x: Job) =>
    x.role || x.description.split("\n")[0].slice(0, 60) || "Untitled role";
  const duplicate =
    j &&
    jobs.find(
      (x) =>
        x.id !== j.id &&
        ((j.url && x.url === j.url) ||
          (j.role &&
            j.company &&
            x.role.trim().toLowerCase() === j.role.trim().toLowerCase() &&
            x.company.trim().toLowerCase() === j.company.trim().toLowerCase())),
    );
  const picker = (x: Job) => (
    <select
      aria-label="Application status"
      value={x.status}
      onChange={(e) => {
        const next = moveJob(
          x,
          e.target.value,
          docs.find((p) => p.id === x.resume),
        );
        if (j) save(next);
        else write(next);
      }}
    >
      {stages.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
  const field = (label: string, k: keyof Job, type = "text") => (
    <label>
      {label}
      {type === "area" ? (
        <textarea
          rows={k === "description" ? 12 : 5}
          value={String(j?.[k] || "")}
          onChange={(e) => update({ [k]: e.target.value })}
        />
      ) : (
        <input
          type={type}
          value={String(j?.[k] || "")}
          onChange={(e) => update({ [k]: e.target.value })}
        />
      )}
    </label>
  );
  if (!loaded) return <p>{error || "Loading applications…"}</p>;
  return (
    <div className="tracker">
      {error && (
        <div role="alert">
          {error}
          <button
            onClick={() => {
              fail("");
              failed.current.forEach(({ j, remove }) => write(j, remove));
            }}
          >
            Retry saves
          </button>
        </div>
      )}
      {!j ? (
        <>
          <div className="bar">
            <div>
              <h1>Applications</h1>
              <p>From your first shortlist to a signed offer.</p>
            </div>
            <button className="primary" onClick={() => open(blank(master?.id))}>
              <Plus />
              Add job
            </button>
          </div>
          <div className="metrics">
            {[
              ["All jobs", jobs.length, "All"],
              ["Applied", jobs.filter((x) => x.applied).length, "History"],
              [
                "Interviews",
                jobs.filter((x) => x.status === "Interview").length,
                "Interview",
              ],
              ["Follow up or deadline", jobs.filter(due).length, "Due"],
            ].map(([name, n, key]) => (
              <button
                key={name}
                className={filter === key ? "chosen" : ""}
                onClick={() => show(String(key))}
              >
                <small>{name}</small>
                <strong>{n}</strong>
              </button>
            ))}
          </div>
          <div className="bar">
            <label className="search">
              <Search />
              <input
                placeholder="Search jobs"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              aria-label="Filter jobs"
              value={filter}
              onChange={(e) => show(e.target.value)}
            >
              {["All", "History", "Due", ...stages].map((t) => (
                <option key={t} value={t}>
                  {t === "History"
                    ? "All applied"
                    : t === "Due"
                      ? "Due today or earlier"
                      : t}
                </option>
              ))}
            </select>
            <small>{saving}</small>
          </div>
          {!jobs.length && (
            <div className="welcome">
              <BriefcaseBusiness />
              <div>
                <h2>Save your first opportunity</h2>
                <p>
                  Paste the job description to uncover priorities, compare
                  skills and plan your next step.
                </p>
              </div>
              <button onClick={() => open(blank(master?.id))}>
                <Sparkles />
                Analyze a posting
              </button>
            </div>
          )}
          <div className="board">
            {stages
              .filter((s) => !stages.includes(filter) || s === filter)
              .map((s, i) => {
                const group = visible.filter((x) => x.status === s);
                return (
                  <section
                    key={s}
                    className={"lane lane" + stages.indexOf(s)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const x = jobs.find((v) => v.id === drag.current);
                      if (x && x.status !== s)
                        write(
                          moveJob(
                            x,
                            s,
                            docs.find((a) => a.id === x.resume),
                          ),
                        );
                      drag.current = "";
                    }}
                  >
                    <div className="row">
                      <i />
                      {s}
                      <small>{group.length}</small>
                      <button
                        aria-label={"Add job to " + s}
                        onClick={() =>
                          open(moveJob(blank(master?.id), s, master))
                        }
                      >
                        <Plus />
                      </button>
                    </div>
                    {group.map((x) => (
                      <article
                        key={x.id}
                        draggable
                        onDragStart={(e) => {
                          drag.current = x.id;
                          e.dataTransfer.setData("text/plain", x.id);
                        }}
                        onDragEnd={() => (drag.current = "")}
                      >
                        <button onClick={() => open(x)}>
                          <span className="stamp">
                            {(x.company || "?").slice(0, 2).toUpperCase()}
                          </span>
                          <div>
                            <b>{x.company || "Company pending"}</b>
                            <h3>{heading(x)}</h3>
                          </div>
                        </button>
                        <p>
                          {[x.location, x.work].filter(Boolean).join(" · ")}
                        </p>
                        {x.analysis && (
                          <small>
                            {x.analysis.signature ===
                            signature(
                              x,
                              docs.find((a) => a.id === x.resume),
                            )
                              ? "Analysis ready"
                              : "Analysis outdated"}
                          </small>
                        )}
                        {x.submitted && <small> · Resume saved</small>}
                        {x.status === "Applied" && !x.submitted && (
                          <small>
                            Save your submitted version in Documents
                          </small>
                        )}
                        {(x.follow || x.deadline) && (
                          <p className={due(x) ? "urgent" : ""}>
                            {x.follow && "Follow up " + x.follow}
                            {x.deadline && !x.applied && " · Due " + x.deadline}
                          </p>
                        )}
                        {picker(x)}
                      </article>
                    ))}
                    {!group.length && (
                      <div className="drop">Drop a job here</div>
                    )}
                  </section>
                );
              })}
          </div>
        </>
      ) : (
        <>
          <div className="bar">
            <button
              onClick={() => {
                open(null);
                back();
              }}
            >
              <ArrowLeft />
              Applications
            </button>
            <small>{saving || "Autosaves as you type"}</small>
            <button
              title="Delete application"
              onClick={() => {
                if (
                  confirm(
                    "Delete this application and its saved history? Your resume library will remain intact.",
                  )
                ) {
                  write(j, true);
                  open(null);
                  back();
                }
              }}
            >
              <Trash2 />
            </button>
          </div>
          <h1>{j.role || "Job analyzer"}</h1>
          <p>
            {j.company || "Save a posting and compare it with your resume."}
          </p>
          <div className="jobgrid">
            <div>
              <div className="jobbox">
                <div className="row">
                  {["Posting", "Follow-up", "Documents"].map((t, i) => (
                    <button
                      className={page === i ? "active" : ""}
                      key={t}
                      onClick={() => view(i)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <label>Stage{picker(j)}</label>
                {duplicate && (
                  <p className="urgent">
                    Possible duplicate · {duplicate.company} —{" "}
                    {duplicate.status}
                  </p>
                )}
                {page === 0 ? (
                  <>
                    <div className="pair">
                      {field("Company", "company")}
                      {field("Job title", "role")}
                    </div>
                    {field("Posting URL", "url", "url")}
                    {url(j.url) && (
                      <a href={url(j.url)} target="_blank" rel="noreferrer">
                        Open posting <ExternalLink />
                      </a>
                    )}
                    {field("Job description", "description", "area")}
                    <div className="pair">
                      {field("Location", "location")}
                      {field("Work arrangement", "work")}
                      {field("Salary range", "salary")}
                      {field("Deadline", "deadline", "date")}
                    </div>
                  </>
                ) : page === 1 ? (
                  <>
                    <div className="pair">
                      {field("Applied on", "applied", "date")}
                      {field("Follow up", "follow", "date")}
                    </div>
                    {field("Recruiter and contact", "recruiter")}
                    {field("Referral", "referral")}
                    {field("Interview rounds", "rounds", "area")}
                    {field("Notes and next steps", "notes", "area")}
                    <h3>Stage history</h3>
                    <p>{j.created} · Saved</p>
                    {j.history.map((h, i) => (
                      <p key={i}>
                        {h.date} · {h.status}
                      </p>
                    ))}
                  </>
                ) : (
                  <>
                    {field("Cover letter", "letter", "area")}
                    <h3>Submitted resume</h3>
                    <p>
                      {j.submitted
                        ? j.submitted.title + " · Frozen copy saved"
                        : "Moving to Applied saves a separate copy of the linked resume."}
                    </p>
                    {j.submitted && (
                      <button
                        onClick={() => {
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(
                            new Blob([JSON.stringify(j.submitted)], {
                              type: "application/json",
                            }),
                          );
                          a.download = "Submitted_resume.json";
                          a.click();
                          setTimeout(() => URL.revokeObjectURL(a.href), 5000);
                        }}
                      >
                        <FileText />
                        Download backup
                      </button>
                    )}
                    <button
                      className="link"
                      disabled={!d}
                      onClick={() => {
                        if (
                          d &&
                          (!j.submitted ||
                            confirm(
                              "Replace the saved submission with this resume?",
                            ))
                        )
                          update({ submitted: structuredClone(d) });
                      }}
                    >
                      Save linked version as submitted
                    </button>
                  </>
                )}
              </div>
              <div className="jobbox">
                <h3>Resume for this role</h3>
                <label>
                  Compare against
                  <select
                    value={j.resume}
                    onChange={(e) => update({ resume: e.target.value })}
                  >
                    <option value="">Posting only</option>
                    {j.resume && !d && (
                      <option value={j.resume}>Resume removed</option>
                    )}
                    {docs.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                        {x.master ? " · Master" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Choose the final tailored resume here before marking the job
                  Applied. Start from{" "}
                  {d ? "a separate copy of this resume" : "a blank resume"} with
                  the posting attached. Your original stays unchanged.
                </p>
                <button
                  className="primary"
                  disabled={!j.description.trim()}
                  onClick={() => {
                    const copy = {
                      ...(d ? structuredClone(d) : fresh()),
                      id: crypto.randomUUID(),
                      master: false,
                      company: j.company,
                      target: j.role,
                      job: j.description,
                      market: j.location || "Canada",
                      title:
                        [j.company, j.role].filter(Boolean).join(" · ") ||
                        "Application resume",
                      review: {},
                    };
                    update({
                      resume: copy.id,
                      status: j.status === "Saved" ? "Preparing" : j.status,
                      history:
                        j.status === "Saved"
                          ? [
                              ...j.history,
                              {
                                date: new Date().toLocaleDateString(),
                                status: "Preparing",
                              },
                            ]
                          : j.history,
                    });
                    create(copy, 2);
                  }}
                >
                  {d ? "Prepare a copy" : "Create resume"}
                  <ArrowRight />
                </button>
              </div>
            </div>
            <Analysis j={j} d={d} save={save} />
          </div>
        </>
      )}
    </div>
  );
}
