import { config, processAI, ReviewError } from "./ai.mjs";
import "./build.mjs";
import http from "node:http";
import {
  readFile,
  writeFile,
  mkdir,
  rename,
  readdir,
  rm,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright-core";
let port = 4317, host, origin;
const dir = "db/resumes/";
for (const d of [dir, "db/applications", "db/exports", "db/uploads"])
  await mkdir(d, { recursive: true });
const atomic = async (path, data) => {
  const tmp = path + randomUUID();
  await writeFile(tmp, data, { mode: 0o600 });
  await rename(tmp, path);
};
const load = async (id) =>
  JSON.parse(await readFile(dir + id + ".json", "utf8"));
const server = http.createServer(async (req, res) => {
    const send = (x, type = "application/json") => {
      res.setHeader("Content-Type", type);
      res.end(type === "application/json" ? JSON.stringify(x) : x);
    };
    res.setHeader("Cache-Control", "no-store");
    const path = req.url;
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== origin) ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        return res.writeHead(403).end();
      if (req.method === "GET") {
        if (path === "/ai-status") {
          const { apiKey, model } = await config();
          return send({ enabled: !!apiKey, model });
        }
        if (path === "/")
          return send(
            '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Monisha job tracker</title><link rel="stylesheet" href="/app.css"><body style="margin:0"><div id="root"></div><script type="module" src="/app.js"></script></body></html>',
            "text/html",
          );
        if (/^\/[\w-]+\.(css|js|mjs|woff2)$/.test(path))
          return send(
            await readFile("dist" + path),
            path.endsWith("css")
              ? "text/css"
              : path.endsWith("woff2")
                ? "font/woff2"
                : "text/javascript",
          );
        if (path === "/applications") {
          const files = await readdir("db/applications");
          return send(
            await Promise.all(
              files
                .filter((f) => f.endsWith(".json"))
                .map(async (f) =>
                  JSON.parse(await readFile("db/applications/" + f, "utf8")),
                ),
            ),
          );
        }
        if (path === "/api")
          return send(
            await Promise.all(
              (await readdir(dir))
                .filter((n) => n.endsWith(".json"))
                .map((n) => load(n.slice(0, -5))),
            ),
          );
      }
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json"
      )
        return res.writeHead(404).end();
      let data = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        data += chunk;
        if (data.length > 16000000) return res.writeHead(413).end();
      }
      if (path === "/ai") {
        if (req.headers.origin !== origin || data.length > 200000)
          return res.writeHead(400).end();
        try {
          const { mode, input } = JSON.parse(data);
          return send(await processAI(mode, input));
        } catch (e) {
          res.statusCode = 422;
          return send({
            error:
              e instanceof ReviewError
                ? e.message
                : e.status === 401
                  ? "Invalid API key. Check .env/secrets."
                  : e.code === "credit_balance_exhausted" ||
                      e.type === "insufficient_quota"
                    ? "OpenAI API credits are exhausted. Check billing at platform.openai.com or use a funded project key."
                    : e.code === "model_not_found"
                      ? "Model unavailable. Check OPENAI_MODEL in .env/secrets."
                      : e.status === 429
                        ? "Check OpenAI quota and rate limits."
                        : "Could not complete AI review. Check model access and connection.",
          });
        }
      }
      const body = JSON.parse(data),
        id = body.id;
      if (!/^[a-f0-9-]{36}$/.test(id)) return res.writeHead(400).end();
      if (path === "/applications/save" || path === "/applications/delete") {
        const f = "db/applications/" + id + ".json";
        if (path.endsWith("delete")) await rm(f, { force: true });
        else await atomic(f, data);
        return send(true);
      }
      const file = dir + id + ".json";
      if (path === "/save") {
        await atomic(file, data);
        return send(true);
      }
      if (path === "/delete") {
        await rm(file, { force: true });
        return send(true);
      }
      if (
        path === "/upload" &&
        ["pdf", "txt", "docx", "json"].includes(body.ext)
      ) {
        await atomic(
          "db/uploads/" + id + "." + body.ext,
          Buffer.from(body.base64, "base64"),
        );
        return send(true);
      }
      if (path === "/pdf") {
        const browser = await chromium.launch({ headless: true });
        try {
          const page = await browser.newPage();
          await page.goto(origin + "/#print/" + id);
          await page.waitForSelector(".print .frame .sheet");
          await page.evaluate(() => document.fonts.ready);
          const pdf = await page.pdf({
            preferCSSPageSize: true,
            printBackground: true,
            tagged: true,
          });
          await atomic("db/exports/" + id + ".pdf", pdf);
          return send(pdf, "application/pdf");
        } finally {
          await browser.close();
        }
      }
      res.writeHead(404).end();
    } catch (e) {
      console.error(e.message);
      res.writeHead(500).end();
    }
  });
server.on("error", (error) => {
  if (error.code !== "EADDRINUSE" || port >= 4337) throw error;
  console.log("Port " + port + " is busy. Trying " + (++port) + ".");
  start();
});
server.once("listening", () => console.log("Open " + origin));
function start() {
  host = "127.0.0.1:" + port;
  origin = "http://" + host;
  server.listen(port, "127.0.0.1");
}
start();
