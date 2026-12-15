import { blocks } from "./layout";
import React, { useState, useLayoutEffect, useRef } from "react";
import { type Doc } from "./model";
export function Paper({
  d,
  mini = false,
  zoom = 1,
  onMeasure,
}: {
  d: Doc;
  mini?: boolean;
  zoom?: number;
  onMeasure?: (x: {
    pages: number;
    lines: number[];
    overflow: boolean;
  }) => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    measure = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5),
    [pages, setPages] = useState<number[][]>([]);
  const nodes: React.ReactElement[] = [];
  const all = blocks(d);
  const rows = all.map((b, i) => {
    const content = b.runs.map((r, j) =>
      r.href ? (
        <a key={j} href={r.href} target="_blank" rel="noreferrer">
          {r.text}
        </a>
      ) : r.bold ? (
        <b key={j}>{r.text}</b>
      ) : (
        <React.Fragment key={j}>{r.text}</React.Fragment>
      ),
    );
    if (b.type === "heading") return <h3 key={i}>{content}</h3>;
    if (b.type === "name") return <strong key={i}>{content}</strong>;
    if (b.type === "contact") return <small key={i}>{content}</small>;
    return (
      <div key={i} className={b.type} data-exp={b.experience || undefined}>
        {b.date && <span>{b.date}</span>}
        {content}
      </div>
    );
  });
  const head = all.filter((b) =>
    ["name", "role", "contact"].includes(b.type),
  ).length;
  if (head) nodes.push(<header>{rows.slice(0, head)}</header>);
  nodes.push(...rows.slice(head));
  useLayoutEffect(() => {
    const obs = new ResizeObserver(([e]) =>
      setScale(e.contentRect.width / 816),
    );
    obs.observe(box.current!);
    return () => obs.disconnect();
  }, []);
  useLayoutEffect(() => {
    if (mini) return;
    const els = Array.from(measure.current!.children) as HTMLElement[];
    const groups: number[][] = [[]];
    let h = 0;
    const limit = d.theme === 5 ? 930 : 942;
    const heightOf = (el: HTMLElement) =>
      el.getBoundingClientRect().height +
      parseFloat(getComputedStyle(el).marginTop);

    els.forEach((el, i) => {
      const height = heightOf(el);
      let need = height,
        j = i;
      while (
        els[j]?.matches("h3,.position,.stage") &&
        els[j + 1] &&
        !els[j + 1].matches("h3") &&
        (els[j].matches("h3") || !els[j + 1].matches(".position"))
      ) {
        need += heightOf(els[++j]);
      }
      if (h && h + need > limit) {
        groups.push([]);
        h = 0;
      }
      groups.at(-1)!.push(i);
      h += height;
    });
    setPages(groups);
    onMeasure?.({
      pages: groups.length,
      overflow: els.some(
        (e) => heightOf(e) > limit || e.scrollWidth > e.clientWidth + 1,
      ),
      lines: els
        .filter((e) => e.dataset.exp)
        .map((e) => {
          const c = getComputedStyle(e);
          return Math.round(
            (e.getBoundingClientRect().height - parseFloat(c.paddingTop)) /
              parseFloat(c.lineHeight),
          );
        }),
    });
  }, [d, mini]);
  const style = {
    "--ink": d.color,
    "--gap": d.gap + "px",
    fontSize: d.theme === 5 ? 14 : d.size,
    fontFamily:
      d.theme === 5
        ? "Arial, sans-serif"
        : d.font === "Default"
          ? undefined
          : d.font,
  } as React.CSSProperties;
  const k = scale * zoom;
  return (
    <div ref={box} className={"paper t" + d.theme} style={style}>
      {!mini && (
        <article className="sheet measure" ref={measure}>
          {nodes.map((n, i) => React.cloneElement(n, { key: i }))}
        </article>
      )}
      {(mini ? [nodes.map((_, i) => i)] : pages).map((p, i) => (
        <div
          className="frame"
          key={i}
          style={{ width: 816 * k, height: 1056 * k }}
        >
          <article className="sheet" style={{ transform: "scale(" + k + ")" }}>
            {p.map((j) => React.cloneElement(nodes[j], { key: j }))}
          </article>
        </div>
      ))}
    </div>
  );
}
