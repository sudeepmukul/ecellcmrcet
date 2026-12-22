import {
  randomBytes,
  randomUUID,
  scryptSync,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { database, records } from "../database.js";
import { workbook } from "../excel.js";
import { uploadImage, validImage } from "./image.js";

const mediaKinds = ["council", "gallery", "past"];
function siteMedia(db) {
  return {
    council: records(db, "council").sort((a, b) => a.position - b.position),
    gallery: records(db, "gallery").reverse(),
    past: records(db, "past").reverse(),
  };
}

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

function orderCouncil(db, movedId, position) {
  const list = siteMedia(db).council.filter((member) => member.id !== movedId);
  const index = Math.min(position - 1, list.length);
  const update = db.prepare(
    "UPDATE content SET data=json_set(data,'$.position',?), version=version+1 WHERE id=?",
  );
  list.forEach((member, i) => {
    const rank = i + 1 + (movedId && i >= index ? 1 : 0);
    if (rank !== member.position) update.run(rank, member.id);
  });
  return index + 1;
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
  if (mediaKinds.includes(data.kind)) {
    if (data.action === "deleteMedia") {
      if (!old) return error("Item not found.");
      db.prepare("DELETE FROM content WHERE id=?").run(id);
      if (data.kind === "council") orderCouncil(db, null, 1);
      return { id };
    }
    const { images } = data;
    if (
      !Array.isArray(images) ||
      images.length > 20 ||
      !images.every(validImage)
    )
      return error("Choose up to 20 valid images.");
    if (data.kind === "council") {
      const { name, role, position } = data;
      if (
        !valid(name, 80) ||
        !valid(role, 100) ||
        !Number.isInteger(position) ||
        position < 1 ||
        position > 9999 ||
        images.length > 1
      )
        return error("Check name, role and display position.");
      if(data.term && !valid(data.term,25))return error("Check the board term.");
      item = { id, name, role, position, images, previous:data.previous===true, term:data.term||"" };
      for (const key of ["linkedin", "github", "instagram"]) {
        if (!data[key]) continue;
        try {
          const url = new URL(data[key]);
          const domain = key + ".com";
          if (
            url.protocol !== "https:" ||
            url.username ||
            url.password ||
            url.href.length > 500 ||
            !(url.hostname === domain || url.hostname.endsWith("." + domain))
          )
            throw new Error();
          item[key] = url.href;
        } catch {
          return error("Use an https://" + key + ".com profile link.");
        }
      }
      item.position = orderCouncil(db, id, position);
    } else {
      if (!valid(data.title, 120) || !images.length)
        return error("Add a title and at least one photo.");
      item = { id, title: data.title, images };
      if (data.kind === "past") {
        if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date))
          return error("Invalid date.");
        if (data.description && !valid(data.description, 3000))
          return error("Check the event description.");
        item.date = data.date || "";
        item.description = data.description || "";
      } else if (!old) {
        const add = db.prepare(
          "INSERT INTO content VALUES(?, 'gallery', ?, 1)",
        );
        for (const image of [...images].reverse()) {
          const photoId = randomUUID();
          add.run(
            photoId,
            JSON.stringify({ id: photoId, title: data.title, images: [image] }),
          );
        }
        return { saved: images.length };
      } else if (images.length !== 1)
        return error("Choose one replacement image.");
    }
  } else if (data.action === "archive" && old && old.kind === "event") {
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
    return {
      events: records(db, "event").filter((e) => !e.archived),
      posts,
      ...siteMedia(db),
    };
  }
  if (action === "activate" || action === "login")
    return authenticate(db, data);
  const user = db
    .prepare("SELECT email FROM sessions WHERE hash=? AND expires>?")
    .get(session, Date.now());
  if (!user) return error("Sign in to continue.", 401);
  if (action === "uploadImage") return { authorized: true };
  if (action === "deleteMedia" && mediaKinds.includes(data.kind))
    return save(db, data);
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
    ...siteMedia(db),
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
    let result = await database((db) => handle(db, data, session));
    if (data.action === "uploadImage" && result.authorized)
      result = await uploadImage(data.image);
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
    res.writeHead(503).end(
      JSON.stringify({
        message: "Unable to access the database. Please try again.",
      }),
    );
  }
}
