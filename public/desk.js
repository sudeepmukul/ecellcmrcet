import { posts } from "./posts.js";

const sections = {
  news: "Latest News",
  blogs: "Biweekly Blogs",
  resources: "Schemes & Playbooks",
};
const resources = [
  ["Grants & funding", [
    ["NIDHI PRAYAS 2.0", "Developing a physical product? Find a PRAYAS centre and check its prototype grant application window.", "https://nidhi-prayas.org/innovators/"],
    ["Biotechnology Ignition Grant", "Explore BIRAC’s calls for biotech founders working towards a proof of concept.", "https://birac.nic.in/big.php"],
    ["Y Combinator", "See the next accelerator funding cycle, application questions and deadlines.", "https://www.ycombinator.com/apply"],
  ]],
  ["Free playbooks", [
    ["Startup School", "Take YC’s free course on validating an idea, finding co-founders and launching a first product.", "https://www.startupschool.org/"],
    ["Startup Playbook", "Read Sam Altman’s guide to choosing an idea, building a team and finding your first customers.", "https://playbook.samaltman.com/"],
    ["A Guide to Seed Fundraising", "Plan your first round with YC’s guide to investors, pitches and closing a deal.", "https://www.ycombinator.com/library/4A-a-guide-to-seed-fundraising"],
  ]],
];

function currentSection() {
  const key = location.hash.split("/")[1];
  return Object.hasOwn(sections, key) ? key : "news";
}

export function desk() {
  const current = currentSection();
  const links = Object.entries(sections).map(([key, name]) =>
    `<a href="#founders-desk/${key}" ${key === current ? 'aria-current="page"' : ""}>${name}</a>`
  ).join("");
  return `<section class="desk wrap page">
    <h1>Founder’s Desk<span>.</span></h1>
    <div class="desk-links" role="navigation" aria-label="Founder’s Desk">${links}</div>
    <div id="desk-body"></div>
  </section>`;
}

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
});

function renderBlogs(container) {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const published = posts.filter(post => post.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date));
  container.innerHTML = `<div class="desk-heading"><h2>From the E-Cell team</h2>
    <a class="btn" href="mailto:ecell@cmrcet.ac.in?subject=Founder%E2%80%99s%20Desk%20article">Submit a draft ↗</a></div>`;
  if (!published.length) {
    container.append(element("p", "Our first article is coming soon. Every two weeks, CMRCET members will share what they’re building and learning on campus."));
  }
  for (const post of published) {
    const article = document.createElement("details");
    const summary = document.createElement("summary");
    summary.append(element("strong", post.title),
      element("small", post.author + " · " + dateFormat.format(new Date(post.date))));
    article.append(summary, ...post.paragraphs.map(text => element("p", text)));
    container.append(article);
  }
}

function renderResources(container) {
  container.className = "desk-resources";
  for (const [heading, items] of resources) {
    const group = document.createElement("section");
    group.append(element("h2", heading));
    for (const [title, info, url] of items) {
      const link = document.createElement("a");
      link.href = url;
      link.append(element("strong", title), element("p", info));
      group.append(link);
    }
    container.append(group);
  }
}

function entrepreneurUrl(value) {
  try {
    const url = new URL(value);
    if (url.origin === "https://www.entrepreneur.com") return url.href;
  } catch {
    return null;
  }
}

function newsCard(item) {
  const url = entrepreneurUrl(item.querySelector("link")?.textContent.trim());
  const headline = item.querySelector("title")?.textContent.trim();
  if (!url || !headline) return null;
  const link = document.createElement("a");
  link.href = url;
  const preview = entrepreneurUrl(item.getElementsByTagName("media:thumbnail")[0]?.getAttribute("url"));
  if (preview) {
    const image = new Image();
    image.loading = "lazy";
    image.alt = "";
    image.onerror = () => image.remove();
    image.src = preview;
    link.append(image);
  }
  const date = new Date(item.querySelector("pubDate")?.textContent);
  const category = item.querySelector("category")?.textContent.trim();
  const metadata = [category, Number.isFinite(date.getTime()) && dateFormat.format(date)];
  link.append(element("small", metadata.filter(Boolean).join(" · ")), element("strong", headline));
  return link;
}

async function loadNews(container) {
  container.innerHTML = `<div class="desk-heading"><h2>Entrepreneur<span>.</span></h2>
    <a href="https://www.entrepreneur.com/latest.rss">RSS feed ↗</a></div>
    <p role="status">Loading headlines…</p>`;
  const status = container.querySelector("p");
  try {
    const response = await fetch("/api/news", { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Feed unavailable");
    const xml = new DOMParser().parseFromString(await response.text(), "application/xml");
    const cards = [...xml.querySelectorAll("item")].slice(0, 12).map(newsCard).filter(Boolean);
    if (!cards.length) throw new Error("No stories");
    const grid = document.createElement("div");
    grid.className = "desk-news";
    grid.append(...cards);
    status.replaceWith(grid);
  } catch {
    status.innerHTML = `Headlines are temporarily unavailable. <a href="https://www.entrepreneur.com/latest">Read Entrepreneur ↗</a> or <button>try again</button>.`;
    status.querySelector("button").onclick = () => loadNews(container);
  }
}

export function setupDesk() {
  const section = currentSection();
  document.title = sections[section] + " | Founder’s Desk | E-Cell CMRCET";
  const container = document.getElementById("desk-body");
  if (section === "blogs") renderBlogs(container);
  else if (section === "resources") renderResources(container);
  else loadNews(container);
}
