import {
  Document,
  ExternalHyperlink,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import { type Doc } from "./model";
import { blocks } from "./layout";
export async function word(d: Doc) {
  const children = blocks(d).map(({ type, runs, date }) => {
    const center = ["name", "role", "contact"].includes(type);
    const size = {
      name: 44,
      role: 25,
      contact: 19,
      heading: 24,
      position: 22,
      bullet: 21,
      para: 21,
      stage: 21,
    }[type];
    return new Paragraph({
      alignment: center ? "center" : "left",
      keepLines: true,
      keepNext: ["heading", "position", "stage", "name", "role"].includes(type),
      spacing: {
        before:
          type === "heading"
            ? 180
            : type === "position"
              ? 120
              : type === "bullet"
                ? 40
                : 0,
        line: 258,
      },
      tabStops: [{ type: TabStopType.RIGHT, position: 10368 }],
      indent: type === "bullet" ? { left: 360, hanging: 360 } : undefined,
      children: [
        ...(type === "bullet"
          ? [new TextRun({ text: "•   ", font: "Arial", size })]
          : []),
        ...runs.map((r) => {
          const text = new TextRun({
            text: r.text,
            font: "Arial",
            size,
            bold: r.bold,
            color: r.href ? "0000CC" : "000000",
            underline: r.href ? {} : undefined,
          });
          return r.href
            ? new ExternalHyperlink({ link: r.href, children: [text] })
            : text;
        }),
        ...(date
          ? [new TextRun({ text: "\t" + date, font: "Arial", size: 21 })]
          : []),
      ],
    });
  });
  return Packer.toBlob(
    new Document({
      sections: [
        {
          properties: {
            page: {
              size: { width: 12240, height: 15840 },
              margin: { left: 936, right: 936, top: 936, bottom: 936 },
            },
          },
          children,
        },
      ],
    }),
  );
}
