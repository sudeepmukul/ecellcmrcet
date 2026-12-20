import http from "node:http";
import { readFile } from "node:fs/promises";
import admin from "./api/admin.js";
import register from "./api/register.js";
import news from "./api/news.js";
import image from "./api/image.js";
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
    if (path === "/api/image") return image(req, res);
    if (path === "/api/register" || path === "/api/admin") {
      if (req.method === "POST") {
        let body = "";
        req.setEncoding("utf8");
        try {
          for await (const chunk of req) {
            body += chunk;
            if (body.length > (path === "/api/admin" ? 3200000 : 150000))
              return send(413);
          }
          req.body = JSON.parse(body);
        } catch {
          return send(400);
        }
      }
      return path === "/api/admin" ? admin(req, res) : register(req, res);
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
