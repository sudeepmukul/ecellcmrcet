import { database, register } from "../database.js";
import { validateRegistration } from "../registration.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.writeHead(405).end();
  if (req.headers["content-type"]?.split(";")[0] !== "application/json")
    return res.writeHead(415).end();
  try {
    const data = req.body;
    if (!validateRegistration(data)) return res.writeHead(400).end();
    const status = await database((db) => register(db, data));
    res.writeHead(status).end();
  } catch {
    res.writeHead(503).end();
  }
}
