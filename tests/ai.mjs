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
const invalid = { ...first, summary: [{ text: "Unsupported", sources: [] }] };
let step = 0;
const recovered = await processAI("draft", data, async (schema) => {
  assert(!schema.safeParse(invalid).success);
  assert(
    !schema.safeParse({ ...first, olg: [line("Wrong", "cognizant.2")] })
      .success,
  );
  return ++step === 1 ? first : invalid;
});
assert.deepEqual(recovered.summary, first.summary);
assert.match(recovered.questions[0], /summary line 1/);
await assert.rejects(
  processAI("draft", data, async () => invalid),
  /summary line 1/,
);
await assert.rejects(
  processAI("draft", data, async () => ({
    ...first,
    summary: [line("One\nTwo", "olg.2")],
  })),
  /single nonempty line/,
);
const edit = {
  employer: "OLG",
  title: "Developer",
  bullets: "Built services.",
  instruction: "Add testing.",
  additional: "Tested 3 APIs.",
};
const editResult = await processAI(
  "experience",
  edit,
  async (_, task, payload) => {
    assert.equal(payload.employer, "OLG");
    assert(!JSON.stringify(payload).includes("Cognizant"));
    return { bullets: [{ text: "Tested 3 APIs.", sources: ["2"] }] };
  },
);
assert.equal(editResult.text, "Tested 3 APIs.");
await assert.rejects(
  processAI("experience", edit, async () => ({
    bullets: [{ text: "Tested 10 APIs.", sources: ["2"] }],
  })),
  /supporting evidence/,
);
import { metricCount } from "../src/metrics.ts";
assert.equal(
  metricCount("Built Java 17 services and cut latency from 200ms to 100ms."),
  1,
);
assert.equal(metricCount("Built 3 APIs and reduced costs by 20%."), 2);
const quantified = {
  ...data,
  sources: data.sources.map((s) => ({ ...s, text: s.text + " 20% 3 APIs" })),
};
const allowed = {
  ...first,
  olg: [line("Cut latency by 20%.", "olg.2")],
  cognizant: [line("Tested 3 APIs.", "cognizant.2")],
};
await processAI("draft", quantified, async () => allowed);
await assert.rejects(
  processAI("draft", quantified, async () => ({
    ...allowed,
    olg: [...allowed.olg, line("Built 3 APIs.", "olg.2")],
  })),
  /OLG has multiple metrics/,
);
await assert.rejects(
  processAI("experience", edit, async () => ({
    bullets: [{ text: "Tested 3 APIs and 2 services.", sources: ["2"] }],
  })),
  /multiple metrics/,
);
assert.equal(metricCount("Engineered two enterprise AML applications."),1)
await assert.rejects(processAI('draft',{...data,length:'1'},async()=>first),/Summary has/)
