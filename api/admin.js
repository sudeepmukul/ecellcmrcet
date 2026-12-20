import {
  randomBytes,
  randomUUID,
  scryptSync,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { database, records } from "../database.js";
import { workbook } from "../excel.js";

const owner = "ecell@cmrcet.ac.in";
const token = () => randomBytes(32).toString("hex");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const error = (message, status = 400) => ({ message, status });
const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const valid = (value, max) =>
  typeof value === "string" && value.trim() && value.length <= max;

function authenticate(db, data) {
  const email = String(data.email || "")
    .trim()
    .toLowerCase();
  const user = db.prepare("SELECT * FROM users WHERE email=?").get(email);
  if (!valid(data.password, 256) || data.password.length < 12)
    return error("Use 12 to 256 characters for your password.");
  const now = Date.now();
  if (data.action === "activate") {
    const digest = hash(String(data.code));
    const setup = email === owner && !user && process.env.SETUP_HASH === digest;
    if (!setup && !(user?.invite === digest && user.until > now))
      return error("This setup link is invalid or has expired.");
    const salt = token();
    const password =
      salt + ":" + scryptSync(data.password, salt, 64).toString("hex");
    db.prepare(
      "INSERT INTO users(email,password) VALUES(?,?) ON CONFLICT(email) DO UPDATE SET password=excluded.password,invite=NULL,until=NULL,blocked=0,failures=0",
    ).run(email, password);
    db.prepare("DELETE FROM sessions WHERE email=?").run(email);
  } else {
    const denied = error(
      "Check your credentials or wait 10 minutes after repeated attempts.",
      401,
    );
    if (!user?.password || user.blocked > now) return denied;
    const [salt, key] = user.password.split(":");
    if (
      !timingSafeEqual(
        Buffer.from(key, "hex"),
        scryptSync(data.password, salt, 64),
      )
    ) {
      const failures = user.failures + 1;
      db.prepare("UPDATE users SET failures=?,blocked=? WHERE email=?").run(
        failures >= 6 ? 0 : failures,
        failures >= 6 ? now + 600000 : 0,
        email,
      );
      return denied;
    }
    db.prepare("UPDATE users SET failures=0,blocked=0 WHERE email=?").run(
      email,
    );
  }
  const session = token();
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
    hash(session),
    email,
    now + 28800000,
  );
  return { session };
}

function save(db, data) {
  const id = data.id || randomUUID();
  const old = db.prepare("SELECT * FROM content WHERE id=?").get(id);
  if (
    data.id &&
    (!old || data.version !== old.version || data.kind !== old.kind)
  )
    return error(
      "Another member changed this item. Refresh before editing.",
      409,
    );
  let item;
  if (data.action === "archive" && old && old.kind === "event") {
    item = { ...JSON.parse(old.data), archived: !!data.archived };
  } else if (data.kind === "post") {
    if (
      !valid(data.title, 160) ||
      !valid(data.author, 90) ||
      !valid(data.body, 30000)
    )
      return error("Enter a title, author and article.");
    if (data.date && !Number.isFinite(Date.parse(data.date)))
      return error("Invalid publishing time.");
    item = {
      id,
      title: data.title,
      author: data.author,
      body: data.body,
      date: data.date ? new Date(data.date).toISOString() : null,
    };
  } else if (data.kind === "event") {
    const { title, type, when, venue, description, color, fields } = data;
    if (
      !valid(title, 60) ||
      !valid(type, 40) ||
      !valid(when, 100) ||
      !valid(venue, 160) ||
      !valid(description, 3000) ||
      !/^#[0-9a-f]{6}$/i.test(color)
    )
      return error("Complete all event details.");
    if (!Array.isArray(fields) || fields.length > 25)
      return error("Use up to 25 questions.");
    const labels = new Set();
    const questions = [];
    for (const field of fields) {
      if (
        !valid(field.label, 100) ||
        !["text", "textarea", "number", "select", "checkbox", "tel"].includes(
          field.type,
        )
      )
        return error("Check question names and types.");
      const key = field.label.trim().toLowerCase();
      if (labels.has(key) || key === "__proto__")
        return error("Give each question a distinct label.");
      labels.add(key);
      const options = field.type === "select" ? field.options : [];
      if (
        field.type === "select" &&
        (!Array.isArray(options) ||
          !options.length ||
          options.length > 50 ||
          options.some((x) => !valid(x, 120)))
      )
        return error("Add 1–50 options per dropdown.");
      questions.push({
        id: "q" + questions.length,
        label: field.label.trim(),
        type: field.type,
        required: !!field.required,
        options,
      });
    }
    item = {
      id,
      title,
      type,
      when,
      venue,
      description,
      color,
      fields: questions,
      archived: old ? !!JSON.parse(old.data).archived : false,
    };
  } else return error("Unknown content type.");
  db.prepare(
    "INSERT INTO content VALUES(?,?,?,1) ON CONFLICT(id) DO UPDATE SET data=excluded.data,version=version+1",
  ).run(id, data.kind, JSON.stringify(item));
  return { id };
}

function handle(db, data, session) {
  const { action } = data;
  if (action === "site") {
    const posts = records(db, "post").filter(
      (p) => p.date && Date.parse(p.date) <= Date.now(),
    );
    return { events: records(db, "event").filter((e) => !e.archived), posts };
  }
  if (action === "activate" || action === "login")
    return authenticate(db, data);
  const user = db
    .prepare("SELECT email FROM sessions WHERE hash=? AND expires>?")
    .get(session, Date.now());
  if (!user) return error("Sign in to continue.", 401);
  if (action === "logout") {
    db.prepare("DELETE FROM sessions WHERE hash=?").run(session);
    return { session: "" };
  }
  if (action === "save" || action === "archive") return save(db, data);
  if (action === "invite" || action === "remove") {
    if (user.email !== owner)
      return error("Only the administrator can manage access.", 403);
    const email = String(data.email).trim().toLowerCase();
    if (!emailPattern.test(email) || email.length > 150 || email === owner)
      return error("Enter another member’s email.");
    if (action === "remove") {
      db.prepare("DELETE FROM users WHERE email=?").run(email);
      return {};
    }
    const code = token();
    db.prepare(
      "INSERT INTO users(email,invite,until) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET invite=excluded.invite,until=excluded.until",
    ).run(email, hash(code), Date.now() + 86400000);
    return { code, email };
  }
  if (action !== "dashboard" && action !== "export")
    return error("Unknown action.");
  const rows = db
    .prepare("SELECT * FROM registrations ORDER BY created DESC")
    .all();
  return {
    email: user.email,
    events: records(db, "event"),
    posts: records(db, "post"),
    members:
      user.email === owner
        ? db
            .prepare(
              "SELECT email,password IS NOT NULL AS active FROM users WHERE email<>?",
            )
            .all(owner)
        : null,
    rows: rows.map((row) => ({ ...row, answers: JSON.parse(row.answers) })),
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  try {
    const data = req.method === "GET" ? { action: "site" } : req.body;
    if (
      req.method !== "GET" &&
      (req.method !== "POST" ||
        req.headers["content-type"]?.split(";")[0] !== "application/json" ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin &&
          new URL(req.headers.origin).host !== req.headers.host))
    )
      return res.writeHead(403).end("{}");
    const session = hash(
      req.headers.cookie?.match(/(?:^|; *)ecell=([a-f0-9]{64})/)?.[1] || "",
    );
    const result = await database((db) => handle(db, data, session));
    if ("session" in result) {
      res.setHeader(
        "Set-Cookie",
        "ecell=" +
          result.session +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
          (result.session ? 28800 : 0) +
          (process.env.VERCEL ? "; Secure" : ""),
      );
      delete result.session;
    }
    if (data.action === "export" && !result.status) {
      const bytes = await workbook(result, data.event);
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader("Content-Disposition", 'attachment; filename="ecell.xlsx"');
      return res.end(bytes);
    }
    res.writeHead(result.status || 200).end(JSON.stringify(result));
  } catch (err) {
    console.error("Admin request failed", err.name, err.code);
    res
      .writeHead(503)
      .end(
        JSON.stringify({
          message: "Unable to access the database. Please try again.",
        }),
      );
  }
}
