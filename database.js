import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { get, head, put, BlobPreconditionFailedError } from "@vercel/blob";
import { events, team, photos } from "./public/data.js";

const path = "database/ecell.sqlite";
const read = (key) => get(key, { access: "private", useCache: false,headers:{"Accept-Encoding":"identity"} });
export const cloud =
  Boolean(process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN) &&
  !process.env.DB_FILE;
const insert =
  "INSERT OR IGNORE INTO registrations(event,name,email,roll,created,answers) VALUES(?,?,?,?,?,?)";

function initialize(db, previous) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS registrations(event TEXT, name TEXT, email TEXT, roll TEXT, created TEXT, answers TEXT DEFAULT '{}', PRIMARY KEY(event,email), UNIQUE(event,roll));
    CREATE TABLE IF NOT EXISTS content(id TEXT PRIMARY KEY, kind TEXT, data TEXT, version INTEGER);
    CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY, password TEXT, invite TEXT UNIQUE, until INTEGER, failures INTEGER DEFAULT 0, blocked INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, email TEXT REFERENCES users(email) ON DELETE CASCADE, expires INTEGER);
  `);
  if (
    !db
      .prepare("PRAGMA table_info(registrations)")
      .all()
      .some((c) => c.name === "answers")
  )
    db.exec("ALTER TABLE registrations ADD COLUMN answers TEXT DEFAULT '{}'");
  const seed = db.prepare(
    "INSERT OR IGNORE INTO content VALUES(?, 'event', ?, 1)",
  );
  for (const event of events)
    seed.run(event.id, JSON.stringify({ ...event, fields: [] }));
  const add = db.prepare(insert);
  for (const item of previous)
    add.run(
      item.event,
      item.name,
      item.email,
      item.roll,
      item.created,
      JSON.stringify(item.answers || {}),
    );
}

async function importLegacy() {
  const batches = await Promise.all(
    events.map(async (event) => {
      const source = await read("registrations/" + event.id + ".json");
      return source ? await new Response(source.stream).json() : [];
    }),
  );
  return batches.flat();
}

// Each invocation works on an isolated snapshot. Only the current ETag can commit.
export async function database(operation) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const source = cloud ? await read(path) : null;
    const previous = cloud && !source ? await importLegacy() : [];
    const dir = cloud && mkdtempSync(join(tmpdir(), "ecell-"));
    const file = cloud
      ? join(dir, "data.sqlite")
      : process.env.DB_FILE || "registrations.sqlite";
    try {
      if (source)
        writeFileSync(
          file,
          new Uint8Array(await new Response(source.stream).arrayBuffer()),
        );
      const db = new DatabaseSync(file);
      let result, changed;
      try {
        db.exec(
          "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE",
        );
        if (!source) initialize(db, previous);
        const count = () => db.prepare("SELECT total_changes() AS n").get().n;
        const before = count();
        if (db.prepare("PRAGMA user_version").get().user_version < 1) {
          const seed = db.prepare("INSERT INTO content VALUES(?,?,?,1)");
          const image = (i) => "/media/" + (i + 1) + ".webp";
          team.forEach((member, i) => {
            const id = "member-" + i;
            seed.run(
              id,
              "council",
              JSON.stringify({ ...member, id, position: i + 1, images: [] }),
            );
          });
          photos.forEach((title, i) => {
            const id = "photo-" + i;
            seed.run(
              id,
              "gallery",
              JSON.stringify({ id, title, images: [image(i)] }),
            );
          });
          for (const i of [3, 4, 5, 2]) {
            const id = "past-" + i;
            seed.run(
              id,
              "past",
              JSON.stringify({ id, title: photos[i], images: [image(i)] }),
            );
          }
          db.exec("PRAGMA user_version=1");
        }
        result = operation(db);
        changed = count() !== before;
        db.exec("COMMIT");
      } finally {
        db.close();
      }
      if (cloud && (!source || changed)) {
        try {
          let etag;
          if (source) {
            const metadata = await head(path);
            const normalize = value => value?.replace(/^W\//,"").replaceAll('"',"");
            if (!metadata.etag || normalize(metadata.etag)!==normalize(source.blob.etag)) {
              if(attempt===0)console.warn("Snapshot version mismatch",metadata.etag?.length,source.blob.etag?.length);
              continue;
            }
            etag=metadata.etag;
          }
          await put(path, readFileSync(file), {
            access: "private",
            contentType: "application/octet-stream",
            addRandomSuffix: false,
            ...(source
              ? { allowOverwrite: true, ifMatch: etag }
              : {}),
          });
        } catch (err) {
          if(attempt===0)console.warn("Snapshot update failed",err.name,err.code,err instanceof BlobPreconditionFailedError,!!source);
          if (
            err instanceof BlobPreconditionFailedError ||
            (!source && (await read(path)))
          )
            continue;
          throw err;
        }
      }
      return result;
    } finally {
      if (dir) rmSync(dir, { recursive: true, force: true });
    }
  }
  throw new Error("Database busy");
}

export function records(db, kind) {
  return db
    .prepare("SELECT data,version FROM content WHERE kind=? ORDER BY rowid")
    .all(kind)
    .map((row) => ({ ...JSON.parse(row.data), version: row.version }));
}

export function register(db, data) {
  const event = records(db, "event").find(
    (e) => e.id === data.event && !e.archived,
  );
  if (!event) return 400;
  if (data.version !== undefined && data.version !== event.version) return 412;
  const answers = {};
  for (const field of event.fields) {
    const value = data[field.id] ?? "";
    if (
      typeof value !== "string" ||
      value.length > 1000 ||
      (field.required && !value.trim())
    )
      return 400;
    if (value && field.type === "select" && !field.options.includes(value))
      return 400;
    if (value && field.type === "number" && !Number.isFinite(Number(value)))
      return 400;
    if (field.type === "checkbox" && value && value !== "Yes") return 400;
    answers[field.label] = value.trim();
  }
  return db
    .prepare(insert)
    .run(
      data.event,
      data.name.trim(),
      data.email.toLowerCase(),
      data.roll.toUpperCase(),
      new Date().toISOString(),
      JSON.stringify(answers),
    ).changes
    ? 201
    : 409;
}
