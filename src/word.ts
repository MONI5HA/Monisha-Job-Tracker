import {
  Document,
  BorderStyle,
  LineRuleType,
  ExternalHyperlink,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import { type Doc } from "./model";
import { blocks } from "./layout";
export async function word(d: Doc, fit = 0) {
  const signature = d.theme >= 6;
  const navy = d.theme === 6,
    slate = d.theme === 8;
  const name = navy ? "14213D" : slate ? "1E293B" : "000000",
    ink = navy ? "19365A" : slate ? "334155" : "111111",
    muted = navy ? "475569" : slate ? "526478" : "343434";
  const margin = fit ? 720 : 936;
  const children = blocks(d).map(({ type, runs, date, credential }) => {
    const center = !slate && ["name", "role", "contact"].includes(type);
    const size = {
      name: signature ? 46 : 44,
      role: signature ? 26 : 25,
      contact: 19,
      heading: 24,
      position: 22,
      bullet: fit === 3 ? 20 : 21,
      para: fit === 3 ? 20 : 21,
      stage: fit === 3 ? 20 : 21,
    }[type];
    return new Paragraph({
      border:
        type === "heading" && (navy || slate)
          ? {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 5,
                color: navy ? "CBD5E1" : "B7C6D6",
                space: 1,
              },
            }
          : undefined,
      alignment: center ? "center" : "left",
      keepLines: true,
      keepNext: ["heading", "position", "stage", "name", "role"].includes(type),
      spacing: {
        before:
          type === "heading"
            ? fit
              ? 160
              : 180
            : type === "position"
              ? 120
              : type === "bullet"
                ? 40
                : 0,
        after: signature && type === "heading" ? 40 : 0,
        line: signature
          ? type === "name"
            ? 510
            : type === "role"
              ? 310
              : type === "heading"
                ? 270
                : fit === 3
                  ? 220
                  : 235
          : fit
            ? 240
            : 258,
        lineRule: signature ? LineRuleType.EXACT : LineRuleType.AUTO,
      },
      tabStops: [{ type: TabStopType.RIGHT, position: 12240 - 2 * margin }],
      indent: type === "bullet" ? { left: 360, hanging: 360 } : undefined,
      children: [
        ...(type === "bullet"
          ? [new TextRun({ text: "•   ", font: "Arial", size })]
          : []),
        ...runs.map((r, i) => {
          const text = new TextRun({
            text: r.text,
            font: "Arial",
            size: credential
              ? r.bold
                ? 21
                : 20
              : signature && type === "position" && i > 0
                ? 21
                : size,
            bold: r.bold,
            color: r.href
              ? navy
                ? "1D4ED8"
                : slate
                  ? "285970"
                  : signature
                    ? "151515"
                    : "0000CC"
              : type === "name"
                ? name
                : type === "heading" || type === "role"
                  ? ink
                  : (credential && !r.bold) || type === "contact"
                    ? muted
                    : "171717",
            underline: r.href ? {} : undefined,
          });
          return r.href
            ? new ExternalHyperlink({ link: r.href, children: [text] })
            : text;
        }),
        ...(date
          ? [
              new TextRun({
                text: "\t" + date,
                font: "Arial",
                size: 20,
                color: muted,
              }),
            ]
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
              margin: {
                left: margin,
                right: margin,
                top: margin,
                bottom: margin,
              },
            },
          },
          children,
        },
      ],
    }),
  );
}
