export const themes = [
  "Meridian",
  "Editorial",
  "Horizon",
  "Classic",
  "Column",
  "Monisha · ATS",
  "Executive Navy",
  "Minimal Black",
  "Modern Slate",
];
export const colors = [
  "#245c57",
  "#82364b",
  "#24355c",
  "#22232b",
  "#5546a6",
  "#111111",
  "#19365A",
  "#111111",
  "#334155",
];
export const fields = {
  name: "Full name",
  role: "Target role",
  email: "Email",
  phone: "Phone",
  city: "Location",
  linkedin: "LinkedIn URL",
  github: "GitHub URL",
  link: "Portfolio URL",
};
export const entry = () => ({
  title: "",
  org: "",
  dates: "",
  text: "",
  location: "",
  url: "",
});
export const section = (label: string) => ({ label, items: [entry()] });
export const fresh = (theme = 6) => ({
  id: crypto.randomUUID() as string,
  title: "Untitled resume",
  modified: Date.now(),
  theme,
  color: colors[theme],
  size: 14,
  gap: theme >= 5 ? 12 : 16,
  font: theme >= 5 ? "Arial" : "Default",
  job: "",
  name: "",
  role: "",
  email: "",
  phone: "",
  city: "",
  link: "",
  linkedin: "",
  github: "",
  company: "",
  target: "",
  market: "Canada",
  verified: "",
  length: "Auto",
  educationDates: false,
  master: false,
  masterId: "",
  applicationId: "",
  review: {} as Record<string, string>,
  sections: [
    "Professional Summary",
    "Technical Skills",
    "Work Experience",
    "Projects",
    "Education",
    "Certifications",
  ].map((label) =>
    label === "Work Experience"
      ? { label, items: [entry(), entry()] }
      : section(label),
  ),
});
export type Doc = ReturnType<typeof fresh>;
export function demo(i: number): Doc {
  const d = fresh(i);
  const n = [
    "Olivia Bennett",
    "James Wilson",
    "Sofia Morgan",
    "Lucas Chen",
    "Maya Brooks",
    "Sam Taylor",
    "Sam Taylor",
    "Jamie Parker",
    "Alex Rivera",
  ][i];
  const dev = i === 1 || i === 3 || i >= 5;
  const role = dev
    ? "Software Engineer"
    : i === 2
      ? "Marketing Manager"
      : "Product Designer";
  const org = dev ? "Cloudbase" : "Forma Studio";
  return {
    ...d,
    name: n,
    role,
    email: n.split(" ")[0].toLowerCase() + "@example.com",
    phone: "(416) 555-0142",
    city: "Toronto, ON",
    link: "linkedin.com/in/" + n.split(" ")[0].toLowerCase(),
    sections: [
      {
        label: "Summary",
        items: [
          {
            ...entry(),
            text: dev
              ? "Software engineer with 6 years of experience building reliable cloud services and developer tools. Skilled in TypeScript, distributed systems and API design."
              : i === 2
                ? "Growth marketer with 7 years of experience leading integrated campaigns for consumer brands. Specializes in brand strategy, content and customer engagement."
                : "Product designer with 6 years of experience turning complex workflows into intuitive digital products. Focused on accessible design systems and user research.",
          },
        ],
      },
      {
        label: "Experience",
        items: [
          {
            ...entry(),
            title: "Senior " + role,
            org,
            dates: "2022 – Present",
            text: dev
              ? "Built an event pipeline processing 3 million messages per day.\nReduced API latency by 38% through caching and query optimization."
              : i === 2
                ? "Led a seasonal campaign that increased new subscriptions by 32%.\nManaged a team of five across paid social, email and editorial."
                : "Redesigned onboarding for 80,000 users, increasing activation by 24%.\nBuilt a shared component library adopted by six product teams.",
          },
          {
            ...entry(),
            title: role,
            org: "Northline",
            dates: "2019 – 2022",
            text: "Partnered with cross-functional teams to launch three new products.\nAnalyzed feedback from 200 customers to prioritize improvements.",
          },
        ],
      },
      {
        label: "Education",
        items: [
          {
            ...entry(),
            title: dev ? "BSc, Computer Science" : "Bachelor of Arts",
            org: "University of Toronto",
            dates: "2015 – 2019",
            text: "",
          },
        ],
      },
      {
        label: "Skills",
        items: [
          {
            ...entry(),
            text: dev
              ? "Python, TypeScript, React, PostgreSQL, AWS, Docker, Git"
              : i === 2
                ? "SEO, Google Analytics, Campaign Management, HubSpot"
                : "Figma, Prototyping, User Research, Interaction Design, Accessibility",
          },
        ],
      },
    ],
  };
}
export function analyze(d: Doc) {
  const content = [
    d.role,
    ...d.sections.flatMap((s) => s.items.flatMap((x) => Object.values(x))),
  ]
    .join(" ")
    .toLowerCase();
  const tokens = (s: string) =>
    s.toLowerCase().match(/[a-z0-9]+(?:[.-][a-z0-9]+)*[+#]*/g) || [];
  const skip = new Set(
    "the and for from that with who you your our are have will this join team their work role job can all about years experience skills strong able looking ability including other required knowledge working responsibilities qualifications ideal candidate support new such into across using must more what how well also through they where which has any ensure within build provide tools excellent preferred company seeking position should".split(
      " ",
    ),
  );
  const words = [
    ...new Set(
      tokens(d.job).filter(
        (w) =>
          !skip.has(w) &&
          !/^\d+$/.test(w) &&
          (w.length > 2 ||
            [
              "ai",
              "ui",
              "ux",
              "go",
              "ml",
              "bi",
              "qa",
              "hr",
              "c#",
              "js",
            ].includes(w)),
      ),
    ),
  ];
  const set = new Set(tokens(content));
  const hit = words.filter((w) => set.has(w)),
    miss = words.filter((w) => !set.has(w));
  const has = (re: RegExp) =>
    d.sections.some(
      (s) =>
        re.test(s.label) &&
        s.items.some((x) => x.text.trim() || x.title.trim()),
    );
  const checks: [boolean, string][] = [
    [!!d.name.trim() && !!d.role.trim(), "Include a name and target role"],
    [
      /\S+@\S+\.\S+/.test(d.email) && d.phone.replace(/\D/g, "").length >= 7,
      "Add an email and phone number",
    ],
    [has(/experience|employment/i), "Include work experience"],
    [has(/education/i), "Include education"],
    [has(/skills/i), "List relevant skills"],
    [
      d.sections.some(
        (s) =>
          /experience|projects/i.test(s.label) &&
          s.items.some((x) => /\d/.test(x.text)),
      ),
      "Quantify an achievement in experience or projects",
    ],
    [
      d.sections.some(
        (s) =>
          /experience/i.test(s.label) &&
          s.items.length > 0 &&
          s.items.every((x) => x.dates && x.org && x.title),
      ),
      "Add job titles, employers and dates",
    ],
  ];
  return {
    checks,
    hit,
    miss,
    score: words.length ? Math.round((hit.length * 100) / words.length) : null,
  };
}
