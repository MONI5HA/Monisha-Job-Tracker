import { fresh } from "../src/model";
import { blocks, filename } from "../src/layout";
import { word } from "../src/word";
import JSZip from "jszip";
import assert from "node:assert/strict";
const d = fresh();
assert.equal(d.theme, 5);
assert.deepEqual(blocks(d), []);
Object.assign(d, {
  name: "Sample Candidate",
  role: "Engineer",
  target: "Backend Developer",
  company: "Example",
  linkedin: "linkedin.com/in/sample",
  job: "PRIVATE_JOB",
  verified: "PRIVATE_SOURCE",
  review: { notes: "PRIVATE_NOTES" },
});
d.sections[0].items[0].text = "Built **test software**.";
d.sections[1].items[0].text = "Languages: Python, Java";
Object.assign(d.sections[2].items[0], {
  org: "Example",
  title: "Engineer",
  dates: "Jan 2024 - Present",
  previous: "Co-op | Jan 2023 – Dec 2023",
  text: "Built software.\nTested software.",
});
Object.assign(d.sections[4].items[0], {
  title: "Degree",
  org: "Example University",
  dates: "HIDDEN_DATE",
});
assert.equal(filename(d), "Sample_Candidate_Backend_Developer_Example");
assert.equal(blocks(d).filter((b) => b.experience).length, 2);
const zip = await JSZip.loadAsync(await (await word(d)).arrayBuffer());
const xml = await zip.file("word/document.xml")!.async("string");
assert(
  !xml.includes("PRIVATE") &&
    !xml.includes("HIDDEN") &&
    xml.includes("Co-op") &&
    xml.includes("Jan 2024 – Present") &&
    !xml.includes("CERTIFICATIONS"),
);
assert(
  (await zip.file("word/_rels/document.xml.rels")!.async("string")).includes(
    "https://linkedin.com/in/sample",
  ),
);

import { applyDraft, input, reviewText } from "../src/tailor";
const data = input(d, d, { pages: 1, lines: [1, 2], overflow: false });
assert(!JSON.stringify(data).includes("Sample Candidate"));
assert(!JSON.stringify(data).includes("PRIVATE_NOTES"));
assert.equal(data.bullets[1].lines, 2);
Object.assign(d.sections[2].items[1], {
  org: "Cognizant",
  title: "Developer",
  dates: "Jan 2020 – Jan 2022",
  text: "Tested APIs.",
});
d.master = true;
const before = JSON.stringify(d);
const candidate = applyDraft(d, {
  positioning: "",
  summary: [],
  skills: [],
  olg: [{ text: "Built services.", sources: ["olg.2"] }],
  cognizant: [{ text: "Tested APIs.", sources: ["cognizant.2"] }],
  questions: [],
  projects: [],
});
assert.equal(JSON.stringify(d), before);
assert(!candidate.master && candidate.id !== d.id);
assert.equal(
  candidate.sections[2].items[0].previous,
  d.sections[2].items[0].previous,
);
assert.equal(candidate.sections[2].items[1].title, "Developer");
import {
  blank,
  moveJob,
  signature,
  occurrences,
  keywordRows,
  due,
} from "../src/jobs";
const job = blank(d.id);
job.description = "Java, JavaScript, Java. Spring Boot, C++, C#, SQL, .NET";
assert.equal(occurrences(job.description, "java"), 2);
assert.equal(occurrences(job.description, "C++"), 1);
assert.equal(occurrences(job.description, ".NET"), 1);
assert.equal(occurrences(job.description, "C#"), 1);
assert(
  keywordRows(job.description, d).some((x) => x.term === "Java" && x.found),
);
const applied = moveJob(job, "Applied", d);
assert(applied.submitted && applied.applied);
const saved = signature(job, d);
d.sections[2].items[0].text = "New achievement";
assert.notEqual(signature(job, d), saved);
assert.notEqual(
  applied.submitted.sections[2].items[0].text,
  d.sections[2].items[0].text,
);
assert.equal(moveJob(applied, "Interview", d).history.length, 2);
assert(due({ ...applied, follow: "2020-01-01" }));
