import { z } from "zod";
export const rubric = [
  ["Job description alignment", 20],
  ["Experience and achievements", 20],
  ["Technical skills and depth", 15],
  ["Quantifiable impact", 10],
  ["ATS compatibility", 10],
  ["Career narrative", 5],
  ["Formatting and readability", 5],
  ["Professional language", 5],
  ["Interview defensibility", 5],
  ["Completeness and consistency", 5],
] as const;
const str = z.string(),
  list = z.array(str);
const line = z.object({ text: str, sources: list });
export const draft = z.object({
  positioning: str,
  summary: z.array(line),
  skills: z.array(line),
  olg: z.array(line),
  cognizant: z.array(line),
  projects: z.array(z.object({ index: z.number(), bullets: z.array(line) })),
  questions: list,
});
export const report = z.object({
  strategy: str,
  careerStory: str,
  progression: str,
  openingStrength: str,
  coherence: str,
  issues: list,
  improvements: list,
  bullets: z.array(
    z.object({
      id: str,
      framework: z.enum([
        "XYZ",
        "CAR",
        "STAR",
        "PAR",
        "APR",
        "WHO",
        "Needs revision",
      ]),
      action: str,
      scope: str,
      method: str,
      impact: str,
      metric: str,
      relevance: str,
      defensibility: str,
      sources: list,
      verdict: z.enum(["Supported", "Verify", "Unsupported"]),
      fix: str,
    }),
  ),
  requirements: z.array(
    z.object({
      requirement: str,
      priority: z.enum(["Critical", "High", "Supporting", "Preferred"]),
      match: z.enum(["Strong match", "Partial match", "Unverified", "Gap"]),
      evidence: str,
    }),
  ),
  scores: z.array(
    z.object({
      category: str,
      points: z.number(),
      reason: str,
      improvement: str,
    }),
  ),
  checks: z.array(z.object({ pass: str, finding: str })),
  interview: list,
});
export type Report = z.infer<typeof report>;
export type Draft = z.infer<typeof draft>;
export const jobReport = z.object({
  mission: str,
  success: list,
  seniority: str,
  signals: z.array(
    z.object({
      quote: str,
      inference: str,
      confidence: z.enum(["Low", "Medium", "High"]),
      ask: str,
    }),
  ),
  requirements: z.array(
    z.object({
      quote: str,
      skill: str,
      priority: z.enum([
        "Required",
        "Preferred",
        "Responsibility",
        "Unspecified",
      ]),
      category: str,
      match: z.enum(["Direct", "Partial", "Unverified", "Gap"]),
      sourceIds: list,
      reason: str,
      action: str,
    }),
  ),
  keywords: z.array(z.object({ term: str, group: str, variants: list })),
  screens: list,
  concerns: list,
  recommendation: str,
  positioning: str,
  interview: list,
});
export type JobReport = z.infer<typeof jobReport>;
