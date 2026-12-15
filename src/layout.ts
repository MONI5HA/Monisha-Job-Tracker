import { type Doc } from "./model";
export type Run = { text: string; bold?: boolean; href?: string };
export type Block = {
  type:
    | "name"
    | "role"
    | "contact"
    | "heading"
    | "position"
    | "bullet"
    | "para"
    | "stage";
  runs: Run[];
  date?: string;
  experience?: boolean;
  credential?: boolean;
};
export function url(s: string) {
  if (!s?.trim()) return;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
    if (u.hostname.includes(".") && /^https?:$/.test(u.protocol) && !u.username)
      return u.href;
  } catch {}
}
const join = (parts: Run[]) =>
  parts
    .filter((x) => x.text?.trim())
    .flatMap((x, i) => (i ? [{ text: " | " }, x] : [x]));
const rich = (text: string) =>
  text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((t) => ({
      text: t.replaceAll("**", ""),
      bold: t.startsWith("**") && t !== text,
    }));
export function blocks(d: Doc) {
  const a: Block[] = [];
  const add = (
    type: Block["type"],
    runs: Run[],
    date = "",
    experience = false,
  ) => {
    if (runs.length || date) a.push({ type, runs, date, experience });
  };
  if (d.name) add("name", [{ text: d.name, bold: true }]);
  if (d.role) add("role", [{ text: d.role }]);
  add(
    "contact",
    join([
      {
        text:
          d.theme >= 6
            ? d.phone.replace(
                /^(?:\+?1)?(\d{3})(\d{3})(\d{4})$/,
                (_, a, b, c) =>
                  (d.phone.length > 10 ? "+1 " : "") +
                  "(" +
                  a +
                  ") " +
                  b +
                  "-" +
                  c,
              )
            : d.phone,
      },
      { text: d.city.replace(/,\s*/g, ", ") },
      { text: d.email, href: d.email ? "mailto:" + d.email : undefined },
      ...[
        [d.linkedin, "LinkedIn"],
        [d.github, "GitHub"],
        [d.link, "Portfolio"],
      ].map(([v, label]) => ({ text: url(v) ? label : v, href: url(v) })),
    ]),
  );
  for (const s of d.sections) {
    const exp = /experience|employment/i.test(s.label),
      edu = /education/i.test(s.label),
      proj = /project/i.test(s.label),
      skills = /skills/i.test(s.label);
    const start = a.length;
    const summary = /summary|^(professional )?profile$/i.test(s.label.trim());
    for (const x of s.items) {
      const date =
        edu && !d.educationDates ? "" : x.dates?.replace(/\s+[-—]\s+/g, " – ");
      add(
        "position",
        join([
          { text: x.title, bold: true },
          { text: proj ? "" : x.org, bold: exp },
          { text: x.location },
          { text: url(x.url) ? "Link" : x.url, href: url(x.url) },
        ]),
        date,
      );
      if (proj && x.org)
        add("stage", [{ text: "Tech: ", bold: true }, { text: x.org }]);
      if (summary) continue;
      for (const raw of x.text.split("\n").filter((t) => t.trim())) {
        const line = raw.trim().replace(/^[-•]\s*/, "");
        const isBullet = exp || proj || /^[-•] /.test(raw);
        const k = line.indexOf(":");
        add(
          isBullet ? "bullet" : "para",
          skills && k > 0
            ? [
                { text: line.slice(0, k + 1), bold: true },
                { text: line.slice(k + 1) },
              ]
            : rich(
                d.theme >= 6 && isBullet && !line.includes("**")
                  ? line.replace(
                      /\b\d+(?:\.\d+)?(?:%|x\b|\+? (?:users|services|APIs|teams|hours|minutes|applications)\b)/i,
                      "**$&**",
                    )
                  : line,
              ),
          "",
          exp,
        );
      }
    }
    if (summary) {
      const paragraph = s.items
        .flatMap((x) => x.text.split(/\r?\n/))
        .map((l) => l.trim().replace(/^(?:[•●▪]|[-*]\s)\s*/, ""))
        .filter(Boolean)
        .join(" ");
      if (paragraph) add("para", rich(paragraph));
    }
    if (edu || /certificat|credential/i.test(s.label)) {
      for (const row of a.slice(start))
        if (row.type === "position") row.credential = true;
    }
    if (a.length > start)
      a.splice(start, 0, {
        type: "heading",
        runs: [{ text: s.label.toUpperCase(), bold: true }],
      });
  }
  return a;
}
export const filename = (d: Doc) =>
  [d.name, d.target || d.role, d.company]
    .filter(Boolean)
    .join("_")
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, "_") || "Resume";
