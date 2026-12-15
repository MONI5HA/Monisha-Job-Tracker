import assert from "node:assert/strict";
import { processAI } from "../ai.mjs";
import { rubric } from "../src/contract.ts";
const line = (text, id) => ({ text, sources: [id] });
const data = {
  sources: [
    { id: "olg.2", text: "Built services." },
    { id: "cognizant.2", text: "Tested APIs." },
  ],
  job: "Java",
  bullets: [{ id: "olg.bullet1" }, { id: "cognizant.bullet1" }],
};
const first = {
  positioning: "Engineer",
  summary: [line("Engineering services", "olg.2")],
  skills: [],
  olg: [line("Built services.", "olg.2")],
  cognizant: [line("Tested APIs.", "cognizant.2")],
  projects: [],
  questions: [],
};
let calls = 0;
assert.deepEqual(
  await processAI("draft", data, async () => {
    calls++;
    return first;
  }),
  first,
);
assert.equal(calls, 2);
for (const [text, id, reason] of [
  ["Improved by 70%.", "olg.2", /number/],
  ["Built services.", "cognizant.2", /mixed/],
  ["Built services.", "unknown", /citations/],
]) {
  await assert.rejects(
    processAI("draft", data, async () => ({ ...first, olg: [line(text, id)] })),
    reason,
  );
}
const review = {
  strategy: "Test",
  careerStory: "Growth",
  progression: "Test",
  openingStrength: "Test",
  coherence: "Test",
  issues: [],
  improvements: [],
  requirements: [],
  checks: Array(8).fill({ pass: "Pass", finding: "Finding" }),
  interview: Array(10).fill("Question"),
  scores: rubric.map(([category, max]) => ({
    category,
    points: max - 1,
    reason: "Test",
    improvement: "Test",
  })),
  bullets: data.bullets.map(({ id }, i) => ({
    id,
    framework: "WHO",
    action: "Built",
    scope: "APIs",
    method: "Engineering",
    impact: "Review",
    metric: "None",
    relevance: "Related",
    defensibility: "Verify",
    sources: [data.sources[i].id],
    verdict: "Supported",
    fix: "",
  })),
};
const result = await processAI("review", data, async () => review);
assert.equal(
  result.scores.reduce((n, x) => n + x.points, 0),
  90,
);
await assert.rejects(
  processAI("review", data, async () => ({
    ...review,
    bullets: review.bullets.slice(1),
  })),
  /skipped/,
);
review.scores[0].points = 21;
await assert.rejects(
  processAI("review", data, async () => review),
  /rubric/,
);
console.log("Simulated draft, source checks and final review passed");
