const source = "https://www.entrepreneur.com/latest.rss";
let cachedFeed;
let expires = 0;

export default async function news(req, res) {
  if (req.method !== "GET") {
    res.writeHead(405, { Allow: "GET" });
    return res.end();
  }
  if (Date.now() >= expires) {
    try {
      const upstream = await fetch(source, {
        headers: { Accept: "application/rss+xml, application/xml" },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) throw new Error("Feed unavailable");
      const xml = await upstream.text();
      if (!xml.includes("<item") || !xml.includes("</rss>")) throw new Error("Invalid RSS");
      cachedFeed = xml;
      expires = Date.now() + 300000;
    } catch {
      if (!cachedFeed) {
        res.writeHead(502);
        return res.end();
      }
    }
  }
  res.writeHead(200, {
    "Content-Type": "text/plain; charset=UTF-8",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
  });
  res.end(cachedFeed);
}
