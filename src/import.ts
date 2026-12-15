import { fresh, section, entry, fields } from "./model";
export async function parse(file: File) {
  const ext = file.name.split(".").pop()!.toLowerCase();
  if (!["txt", "json", "pdf", "docx"].includes(ext) || file.size > 10000000)
    throw Error("Choose a PDF, DOCX, TXT or Monisha job tracker JSON file under 10 MB.");
  const d = fresh();
  d.title = file.name.replace(/\.[^.]+$/, "");
  if (ext === "json") {
    const o = JSON.parse(await file.text());
    const string = (x: unknown) => {
      if (typeof x !== "string") throw Error("Invalid backup");
      return x;
    };
    for (const k of [
      ...Object.keys(fields),
      "job",
      "title",
      "target",
      "company",
      "market",
      "verified",
      "length",
    ] as const)
      Object.assign(d, { [k]: string(o[k] ?? "") });
    if (
      ![0, 1, 2, 3, 4, 5].includes(o.theme) ||
      !/^#[\da-f]{6}$/i.test(o.color) ||
      !["Default", "Inter", "Georgia", "Arial"].includes(o.font)
    )
      throw Error("Invalid theme");
    Object.assign(d, {
      theme: o.theme,
      educationDates: o.educationDates === true,
      review: Object.fromEntries(
        Object.entries(o.review || {}).filter(([, v]) => typeof v === "string"),
      ),
      color: o.color,
      font: o.font,
      size: Math.max(12, Math.min(18, Number(o.size) || 14)),
      gap: Math.max(8, Math.min(28, Number(o.gap) || 16)),
    });
    d.sections = o.sections.map((s: any) => ({
      label: string(s.label),
      items: s.items.map((x: any) => ({
        location: string(x.location ?? ""),
        previous: string(x.previous ?? ""),
        url: string(x.url ?? ""),
        title: string(x.title),
        org: string(x.org),
        dates: string(x.dates),
        text: string(x.text),
      })),
    }));
  } else {
    let text = "";
    if (ext === "pdf") {
      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdf.GlobalWorkerOptions.workerSrc = "/worker.mjs";
      const doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
      }).promise;
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        for (const item of (await page.getTextContent()).items)
          if ("str" in item) text += item.str + (item.hasEOL ? "\n" : " ");
        text += "\n";
      }
    } else if (ext === "docx") {
      const m = await import("mammoth");
      text = (await m.extractRawText({ arrayBuffer: await file.arrayBuffer() }))
        .value;
    } else text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length)
      throw Error("No readable text found. Try a text-based PDF or DOCX.");
    d.name = lines.shift()!;
    d.email = text.match(/[\w.+-]+@[\w.-]+\.\w+/)?.[0] || "";
    d.phone =
      text.match(/\+?\d?[ .-]?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/)?.[0] || "";
    d.sections = [];
    let current = section("Summary");
    for (const line of lines) {
      if (
        /^(professional |work |technical |relevant |personal )?(summary|profile|experience|education|projects|skills|certifications|languages|awards|employment history):?$/i.test(
          line,
        )
      ) {
        if (current.items[0].text) d.sections.push(current);
        current = section(line.replace(/:$/, ""));
      } else if (line !== d.email && line !== d.phone)
        current.items[0].text += (current.items[0].text ? "\n" : "") + line;
    }
    if (current.items[0].text) d.sections.push(current);
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
  return { d, upload: { id: d.id, base64, ext } };
}
