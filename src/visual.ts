import type { Doc } from "./model";
import { blocks } from "./layout";
export function inspectLayout(
  els: HTMLElement[],
  groups: number[][],
  limit: number,
  height: (e: HTMLElement) => number,
  d: Doc,
) {
  const checks: { label: string; issue: string }[] = [];
  const check = (label: string, issue = "") => checks.push({ label, issue });
  const coverage = groups.map((g) =>
    Math.round((100 * g.reduce((sum, i) => sum + height(els[i]), 0)) / limit),
  );
  const body = els.filter((e) => e.matches(".para,.bullet,.stage"));
  const sizes = body.map(
    (e) => Math.round(parseFloat(getComputedStyle(e).fontSize) * 75) / 100,
  );
  const dates = els.flatMap((e) =>
    Array.from(e.querySelectorAll<HTMLElement>(".position > span")),
  );
  const bullets = body.filter((e) => e.matches(".bullet"));
  const tooLong: number[] = [],
    heavy: number[] = [],
    wraps: string[] = [];
  const overflow = els.some(
    (e) => height(e) > limit || e.scrollWidth > e.clientWidth + 1,
  );
  check(
    "Page fit",
    overflow
      ? "Content extends beyond the printable area."
      : groups.length > (d.length === "1" ? 1 : 2)
        ? "Shorten the draft to meet the page target."
        : "",
  );
  check(
    "Page balance",
    coverage.some((c) => c < 45)
      ? "A page is less than half full. Check for an unnecessary page break."
      : Math.max(...coverage) > 99
        ? "Very little room remains. Check the bottom margin."
        : "",
  );
  check(
    "Font consistency",
    new Set(sizes).size > 1
      ? "Body sizes differ. Review Design."
      : sizes.some((n) => n < 10)
        ? "Increase the body size to at least 10 pt."
        : "",
  );
  const gaps = els
    .filter((e) => e.matches("h3"))
    .map((e) => parseFloat(getComputedStyle(e).paddingTop) * 0.75);
  check(
    "Section spacing",
    gaps.some((n) => n < 7.9 || n > 14)
      ? "Choose 8–12 pt between sections."
      : "",
  );
  check(
    "Date alignment",
    dates.some(
      (e) =>
        Math.abs(
          e.getBoundingClientRect().right -
            e.parentElement!.getBoundingClientRect().right,
        ) > 2 ||
        e.getBoundingClientRect().height >
          parseFloat(getComputedStyle(e).lineHeight) * 1.5,
    )
      ? "Check dates for wrapping or uneven right edges."
      : "",
  );
  check(
    "Headings stay with content",
    groups.some((g) => els[g.at(-1)!]?.matches("h3,.stage"))
      ? "A heading or project stack ends a page."
      : "",
  );
  for (const e of body) {
    const c = getComputedStyle(e),
      lh = parseFloat(c.lineHeight),
      n = Math.round(
        (e.getBoundingClientRect().height - parseFloat(c.paddingTop)) / lh,
      );
    const index = bullets.indexOf(e) + 1;
    if (index && n > 2) tooLong.push(index);
    const text = e.textContent || "";
    if (
      index &&
      Array.from(e.querySelectorAll("b")).reduce(
        (sum, b) => sum + (b.textContent || "").length,
        0,
      ) >
        text.length * 0.4
    )
      heavy.push(index);
    if (n > 1) {
      const words = [...text.matchAll(/\S+/g)];
      const pos = words.at(-2)?.index;
      if (pos === undefined) continue;
      const range = document.createRange(),
        walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      let offset = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const len = node.textContent?.length || 0;
        if (pos < offset + len) {
          range.setStart(node, pos - offset);
          range.setEnd(e, e.childNodes.length);
          break;
        }
        offset += len;
      }
      const rects = Array.from(range.getClientRects()).filter(
        (r) => r.width > 0,
      );
      if (rects.length && rects.at(-1)!.top - rects[0].top > lh * 0.6)
        wraps.push(index ? "bullet " + index : "“" + text.slice(0, 24) + "…”");
    }
  }
  check(
    "Bullet length",
    tooLong.length
      ? "Over two lines, counting from the top — " + tooLong.join(", ")
      : "",
  );
  check(
    "Selective bolding",
    heavy.length ? "More than 40% bold in bullets " + heavy.join(", ") : "",
  );
  check(
    "Single-word lines",
    wraps.length ? "Check the last line of " + wraps.join(", ") : "",
  );
  check(
    "Bullet indents",
    new Set(bullets.map((e) => getComputedStyle(e).paddingLeft)).size > 1
      ? "Use matching bullet indents."
      : "",
  );
  return { checks, coverage, overflow };
}
export async function verifyPDF(blob: Blob, d: Doc, pages: number) {
  const lib = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined")
    lib.GlobalWorkerOptions.workerSrc = "/worker.mjs";
  const pdf = await lib.getDocument({
    data: await blob.arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  try {
    const text: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const p = await pdf.getPage(i);
      for (const item of (await p.getTextContent()).items)
        if ("str" in item) text.push(item.str);
    }
    const clean = (s: string) =>
      s
        .normalize("NFKC")
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, "");
    const content = clean(text.join(""));
    if (pdf.numPages !== pages)
      return "PDF page count differs from the preview.";
    if (!content) return "No readable text detected in the PDF.";
    const missing = blocks(d)
      .flatMap((b) => [...b.runs.map((r) => r.text), b.date || ""])
      .map(clean)
      .filter((t) => t.length > 2 && !content.includes(t));
    return missing.length
      ? "Some resume text could not be matched in the PDF. Check the export before submitting."
      : "";
  } finally {
    await pdf.destroy();
  }
}
