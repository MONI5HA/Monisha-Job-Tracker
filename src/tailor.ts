import { type Doc, section } from "./model";
import { type Draft, type Report, rubric } from "./contract";
import type { Measure } from "./Review";
const lines = (s: string) =>
  s
    .split("\n")
    .map((x) =>
      x
        .trim()
        .replace(/^[-•]\s*/, "")
        .replaceAll("**", ""),
    )
    .filter(Boolean);
const work = /experience|employment/i;
export const jobs = (d: Doc) =>
  d.sections
    .filter((s) => work.test(s.label))
    .flatMap((s) => s.items)
    .filter((x) => x.org || x.title || x.text || x.dates);
const key = (i: number) => (i === 0 ? "olg" : "cognizant");
export function check(d: Doc) {
  const j = jobs(d);
  if (
    j.length !== 2 ||
    !/\bolg\b|ontario lottery/i.test(j[0].org) ||
    !/cognizant/i.test(j[1].org)
  )
    return "Use separate entries for OLG and Cognizant, in that order.";
  if (j.some((x) => !x.title.trim() || !x.dates.trim() || !x.text.trim()))
    return "Enter official titles, dates and achievements for both employers in Content → Work Experience.";
  return "";
}
export function evidence(source: Doc, d: Doc) {
  const rows: { id: string; text: string }[] = [];
  function append(id: string, text: string) {
    lines(text).forEach((t, i) =>
      rows.push({ id: id + "." + (i + 1), text: t }),
    );
  }
  jobs(source).forEach((x, i) => {
    append(key(i), [x.title, x.org, x.dates].join(" | ") + "\n" + x.text);
  });
  source.sections.forEach((s, i) => {
    if (!work.test(s.label))
      s.items.forEach((x, j) =>
        append(
          "section" + i + "_" + j,
          [s.label, x.title, x.org, x.dates, x.text].filter(Boolean).join("\n"),
        ),
      );
  });
  append(
    "verified",
    [...new Set([source.verified, d.verified])].filter(Boolean).join("\n"),
  );
  return rows;
}
export function input(d: Doc, source: Doc, m: Measure) {
  let n = 0;
  const bullets = jobs(d).flatMap((x, i) =>
    lines(x.text).map((text, j) => ({
      id: key(i) + ".bullet" + (j + 1),
      text,
      words: text.split(/\s+/).length,
      lines: m.lines[n++],
    })),
  );
  return {
    sources: evidence(source, d),
    job: d.job,
    target: d.target,
    company: d.company,
    market: d.market,
    length: d.length,
    headline: d.role,
    layout: {
      pages: m.pages,
      overflow: m.overflow,
      theme: d.theme,
      educationDates: d.educationDates,
    },
    sections: d.sections.map((s) => ({
      label: s.label,
      items: s.items.map((x) => ({
        title: x.title,
        org: x.org,
        text: x.text,
        location: x.location,
        dates: /education/i.test(s.label) && !d.educationDates ? "" : x.dates,
      })),
    })),
    projects: d.sections
      .filter((s) => /project/i.test(s.label))
      .flatMap((s) => s.items.map((x) => x.title)),
    bullets,
  };
}
export function applyDraft(d: Doc, out: Draft) {
  const copy = structuredClone(d);
  const text = (rows: Draft["summary"]) => rows.map((x) => x.text).join("\n");
  const single = (label: string, rows: Draft["summary"]) => {
    const s = section(label);
    s.items[0].text = text(rows);
    return s;
  };
  const items = jobs(copy);
  items[0].text = text(out.olg);
  items[1].text = text(out.cognizant);
  const projects = copy.sections
    .filter((s) => /project/i.test(s.label))
    .flatMap((s) => s.items);
  const picked = out.projects.map((p) => {
    const x = projects[p.index];
    if (!x?.title)
      throw Error(
        "Project could not be mapped to the source. Check project titles.",
      );
    return { ...x, text: text(p.bullets) };
  });
  copy.sections = [
    single("Professional Summary", out.summary),
    single("Technical Skills", out.skills),
    { label: "Work Experience", items },
    {
      label: "Projects",
      items: picked.length ? picked : section("Projects").items,
    },
    ...copy.sections.filter(
      (s) =>
        !/experience|employment|summary|profile|skills|project/i.test(s.label),
    ),
  ];
  return {
    ...copy,
    id: crypto.randomUUID(),
    theme: d.theme >= 5 ? d.theme : 6,
    master: false,
    title: [d.company, d.target, "Tailored"].filter(Boolean).join(" · "),
    review: {} as Record<string, string>,
  };
}
export function reviewText(
  r: Report,
  data: ReturnType<typeof input>,
  draft?: Draft,
) {
  const total = r.scores.reduce((sum, x) => sum + x.points, 0);
  const sources = (ids: string[]) =>
    ids
      .map(
        (id) =>
          id +
          " — " +
          (data.sources.find((s) => s.id === id)?.text || "Missing evidence"),
      )
      .join("\n");
  const starts = new Map<string, number>();
  for (const b of data.bullets) {
    const first = b.text.split(/\s+/)[0].toLowerCase();
    starts.set(first, (starts.get(first) || 0) + 1);
  }
  const flags = [
    ...data.bullets
      .filter(
        (b) =>
          b.lines > 2 ||
          b.words > 30 ||
          /^(worked on|responsible for|helped with|involved in|tasked with|participated in)\b/i.test(
            b.text,
          ),
      )
      .map(
        (b) =>
          b.id +
          " · Review opening and length (" +
          b.words +
          " words, " +
          b.lines +
          " lines).",
      ),
    ...[...starts]
      .filter(([, n]) => n >= 3)
      .map(
        ([verb, n]) => "Repeated opening “" + verb + "” in " + n + " bullets.",
      ),
    ...r.issues,
    ...r.bullets
      .filter(
        (b) => b.verdict !== "Supported" || b.framework === "Needs revision",
      )
      .map((b) => b.id + " · " + b.verdict + " " + b.fix),
    ...(draft?.questions || []),
  ];
  const sections = [
    [
      "Career story",
      r.careerStory,
      r.progression,
      r.openingStrength,
      r.coherence,
    ],
    ["Questions and risks", ...flags, ...r.improvements],
    ["Positioning", r.strategy],
    [
      "Experience validation",
      ...data.bullets.map((b) => {
        const x = r.bullets.find((x) => x.id === b.id)!;
        return [
          b.id + " · " + x.framework + " · " + x.verdict,
          b.text,
          b.words + " words · " + b.lines + " lines",
          "Action — " + x.action,
          "Scope — " + x.scope,
          "Method — " + x.method,
          "Impact — " + x.impact,
          "Metric — " + x.metric,
          "Job relevance — " + x.relevance,
          "Interview — " + x.defensibility,
          "Revision — " + x.fix,
          sources(x.sources),
        ].join("\n");
      }),
    ],
    [
      "Quality score · " + total + "/100",
      ...r.scores.map(
        (s, i) =>
          s.category +
          " · " +
          s.points +
          "/" +
          rubric[i][1] +
          "\n" +
          s.reason +
          " " +
          s.improvement,
      ),
    ],
    [
      "Job alignment",
      ...r.requirements.map(
        (x) =>
          x.priority +
          " · " +
          x.match +
          "\n" +
          x.requirement +
          "\n" +
          x.evidence,
      ),
    ],
    ["Eight final checks", ...r.checks.map((c) => c.pass + " — " + c.finding)],
    ["Interview preparation", ...r.interview],
    ...(draft
      ? [
          [
            "Draft sources",
            ...[
              ...draft.summary,
              ...draft.skills,
              ...draft.projects.flatMap((p) => p.bullets),
            ].map((l) => l.text + "\n" + sources(l.sources)),
          ],
        ]
      : []),
  ];
  return {
    aiReport: sections
      .map(([label, ...content]) => label + "\n" + content.join("\n\n"))
      .join("\n### "),
    aiScore: String(total),
    aiFlags: flags.join("\n"),
    aiStale: "",
  };
}
