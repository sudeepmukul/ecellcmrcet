import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { validateRegistration } from "../registration.js";

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).end();
  }
  if (request.headers["content-type"]?.split(";")[0] !== "application/json") {
    return response.status(415).end();
  }
  const registration = validateRegistration(request.body);
  if (!registration) return response.status(400).end();

  const { event, email, roll } = registration;
  const pathname = `registrations/${event}.json`;
  const options = { access: "private", contentType: "application/json" };
  const readOptions = { access: "private", useCache: false };
  try {
    let current = await get(pathname, readOptions);
    for (let attempt = 0; attempt < 6; attempt++) {
      const entries = current ? await new Response(current.stream).json() : [];
      if (entries.some((entry) => entry.email === email || entry.roll === roll)) {
        return response.status(409).end();
      }
      const updated = [...entries, { ...registration, created: new Date().toISOString() }];
      try {
        await put(pathname, JSON.stringify(updated), {
          ...options,
          ...(current ? { allowOverwrite: true, ifMatch: current.blob.etag } : {}),
        });
        return response.status(201).end();
      } catch (error) {
        // The first writer can win creation while another request is reading.
        const latest = await get(pathname, readOptions);
        if (!(error instanceof BlobPreconditionFailedError) && (current || !latest)) {
          throw error;
        }
        current = latest;
      }
    }
    return response.status(503).end();
  } catch (error) {
    console.error("Registration storage error", error.name);
    return response.status(503).end();
  }
}
