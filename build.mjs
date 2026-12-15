import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["src/app.tsx"],
  bundle: true,
  outdir: "dist",
  minify: true,
  loader: { ".txt": "text", ".woff2": "file" },
  format: "esm",
  splitting: true,
});
await copyFile(
  "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  "dist/worker.mjs",
);
