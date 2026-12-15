import type { Doc } from "./model";
import type { Draft } from "./contract";
import type { Measure } from "./Review";
import { applyDraft } from "./tailor";

// Remove only entire, lower-priority suggestions. The master is never mutated.
export async function onePage(
  base: Doc,
  draft: Draft,
  measure: (d: Doc) => Promise<Measure>,
) {
  const output = structuredClone(draft);
  const omitted: string[] = [];
  const source = { ...base, length: "1", educationDates: false };
  const trim = (items: Draft["olg"], min: number) => {
    if (items.length <= min) return false;
    omitted.push(items.pop()!.text);
    return true;
  };
  while (true) {
    const doc = applyDraft(source, output);
    const metrics = await measure(doc);
    if (metrics.pages === 1 && !metrics.overflow) {
      return { doc, metrics, output, omitted };
    }
    const last = output.projects.at(-1);
    if (last && output.projects.length > 1) {
      omitted.push(...output.projects.pop()!.bullets.map((b) => b.text));
      continue;
    }
    if (
      trim(output.cognizant, 3) ||
      trim(output.olg, 5) ||
      trim(output.skills, 5) ||
      (last && trim(last.bullets, 2))
    )
      continue;
    if (last) {
      omitted.push(...output.projects.pop()!.bullets.map((b) => b.text));
      continue;
    }
    if (
      trim(output.cognizant, 2) ||
      trim(output.olg, 3) ||
      trim(output.skills, 3) ||
      trim(output.summary, 1)
    )
      continue;
    throw Error(
      "This draft still exceeds one page. Shorten optional sections in a copy of the master and try again. The original is unchanged.",
    );
  }
}
