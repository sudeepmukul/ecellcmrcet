import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { get, put } from "@vercel/blob";
import { cloud, database } from "../database.js";

const filePattern = /^[a-f0-9-]{36}\.(webp|jpg)$/;
const folder = process.env.DB_FILE
  ? process.env.DB_FILE + ".uploads"
  : ".uploads";
export function validImage(url) {
  return (
    typeof url === "string" &&
    (/^\/media\/[1-6]\.webp$/.test(url) ||
      (url.startsWith("/api/image?id=") &&
        filePattern.test(url.slice("/api/image?id=".length))))
  );
}

export async function uploadImage(encoded) {
  if (typeof encoded !== "string" || encoded.length > 3000000)
    return { status: 400, message: "Choose a smaller image." };
  const bytes = Buffer.from(encoded, "base64");
  const webp =
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!webp && !jpeg) return { status: 400, message: "Invalid image format." };
  const name = randomUUID() + (webp ? ".webp" : ".jpg");
  if (cloud)
    await put("site-images/" + name, bytes, {
      access: "private",
      addRandomSuffix: false,
      contentType: webp ? "image/webp" : "image/jpeg",
    });
  else {
    await mkdir(folder, { recursive: true });
    await writeFile(folder + "/" + name, bytes);
  }
  return { url: "/api/image?id=" + name };
}

export default async function image(req, res) {
  const name = new URL(req.url, "https://localhost").searchParams.get("id");
  if (!filePattern.test(name)) return res.writeHead(404).end();
  try {
    const visible = await database((db) =>
      db
        .prepare(
          "SELECT 1 FROM content c, json_each(c.data,'$.images') img WHERE c.kind IN ('past','gallery','council') AND img.value=? LIMIT 1",
        )
        .get("/api/image?id=" + name),
    );
    if (!visible) return res.writeHead(404).end();
    let bytes;
    if (cloud) {
      const blob = await get("site-images/" + name, { access: "private" });
      if (!blob) return res.writeHead(404).end();
      bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
    } else bytes = await readFile(folder + "/" + name);
    res.writeHead(200, {
      "Content-Type": name.endsWith(".jpg") ? "image/jpeg" : "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300, s-maxage=300",
    });
    res.end(bytes);
  } catch {
    res.writeHead(503).end();
  }
}
