import http from "node:http";
import { readFile } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { validateRegistration } from "./registration.js";
import news from "./api/news.js";

const db = new DatabaseSync(process.env.DB_FILE || "registrations.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS registrations (event TEXT, name TEXT, email TEXT, roll TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(event,email), UNIQUE(event,roll))",
);
const save = () =>
  db.prepare(
    "INSERT OR IGNORE INTO registrations(event,name,email,roll) VALUES(?,?,?,?)",
  );
const mime = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  woff2: "font/woff2",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
};
http
  .createServer(async (req, res) => {
    const send = (code, body = "") => {
      res.writeHead(code);
      res.end(body);
    };
    const path = req.url.split("?")[0];
    if (path === "/api/news") return news(req, res);
    if (path === "/api/register" && req.method === "POST") {
      if (req.headers["content-type"] !== "application/json") return send(415);
      let body = "";
      try {
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 4096) return send(413);
        }
        const registration = validateRegistration(JSON.parse(body));
        if (!registration) return send(400);
        const { event, name, email, roll } = registration;
        return send(
          save().run(event, name, email, roll).changes
            ? 201
            : 409,
        );
      } catch (e) {
        console.error(e.code, e.message);
        return send(e instanceof SyntaxError ? 400 : 500);
      }
    }
    const file = path === "/" ? "/index.html" : path;
    if (!/^\/(media\/)?[\w-]+\.\w+$/.test(file)) return send(404);
    try {
      const bytes = await readFile(new URL("./public" + file, import.meta.url));
      res.setHeader(
        "Content-Type",
        (mime[file.split(".").pop()] || "application/octet-stream") +
          "; charset=utf-8",
      );
      if (file.startsWith("/media/"))
        res.setHeader("Cache-Control", "public,max-age=86400");
      send(200, bytes);
    } catch {
      return send(404);
    }
  })
  .listen(Number(process.env.PORT || 3000), function () {
    console.log("E-Cell running on port " + this.address().port);
  });
