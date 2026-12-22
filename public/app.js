import { events } from "./data.js";
import { shelf, setupShelf, openEvent } from "./shelf.js";
import { desk, setupDesk } from "./desk.js";
import { posts } from "./posts.js";
import { escapeText } from "./forms.js";
const $ = (s) => document.querySelector(s);
const main = $("main"),
  nav = $("nav"),
  menu = $("#menu"),
  dialog = $("dialog");
const star =
  '<svg class="star" viewBox="0 0 40 40" aria-hidden="true">' +
  Array.from(
    { length: 6 },
    (_, i) =>
      '<path stroke="currentColor" stroke-width="5" d="M20 0V40" transform="rotate(' +
      i * 30 +
      ' 20 20)"/>',
  ).join("") +
  "</svg>";
const arrow =
  '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14"/></svg>';
const label = (t) => `<div class="label">${star}${t}</div>`;
const title = (t) => `<h1>${t}<span>.</span></h1>`;
const vision = `<section class="wrap pair"><article>${label("01 / Direction")}<h2>Our Vision</h2><p>We want every CMRCET student to have a chance to start a company. We envision a campus where students from different departments find teammates, share tools and build products that solve problems in their communities.</p></article><article>${label("02 / Purpose")}<h2>Our Mission</h2><p>We help students move from a first idea to a working prototype. Through workshops, founder conversations and pitch sessions, teams learn to interview potential customers, test their assumptions and find mentors for the next stage.</p></article></section>`;
let council = [],
  gallery = [],
  past = [];
const palette = events.map((event) => event.color);
function photo(item) {
  return `<button class="photo" data-photo="${item.id}"><img src="${item.images[0]}" alt="${escapeText(item.title)}" loading="lazy"><b>${escapeText(item.title)}${arrow}</b></button>`;
}
function openPhoto(item) {
  let index = 0;
  dialog.className = "lightbox";
  dialog.innerHTML = `<button class="close" aria-label="Close">×</button>
    <img alt="${escapeText(item.title)}">
    ${item.images.length > 1 ? '<div class="album"><button aria-label="Previous photo">←</button><b aria-live="polite"></b><button aria-label="Next photo">→</button></div>' : ""}
    <h3 id="detail">${escapeText(item.title)}</h3>
    ${item.date ? `<time>${new Date(item.date + "T00:00:00").toLocaleDateString("en-IN", { dateStyle: "long" })}</time>` : ""}
    ${item.description ? `<p>${escapeText(item.description)}</p>` : ""}`;
  function showPhoto(step) {
    index = (index + step + item.images.length) % item.images.length;
    dialog.querySelector("img").src = item.images[index];
    if ($(".album"))
      $(".album b").textContent = index + 1 + " / " + item.images.length;
  }
  showPhoto(0);
  if ($(".album")) {
    $(".album button").onclick = () => showPhoto(-1);
    $(".album button:last-child").onclick = () => showPhoto(1);
    dialog.onkeydown = (e) => {
      if (e.key === "ArrowRight") showPhoto(1);
      if (e.key === "ArrowLeft") showPhoto(-1);
    };
  }
  dialog.onclose = () => {
    dialog.onkeydown = null;
  };
  dialog.showModal();
  dialog.scrollTop = 0;
  $(".close").onclick = () => dialog.close();
}
const ribbon = ["Ideate","Prototype","Validate","Pitch","Bootstrap","Incubate","Launch","Fundraise","Scale","Product–Market Fit","Venture Capital","Seed Funding","MVP","Accelerate"].map(word=>star+"<b>"+word+"</b>").join("");
const home = () => `<section class="hero">
<img class="launch" fetchpriority="high" src="media/launch.webp" alt="Screen-printed space shuttle taking off">
<div class="intro">${label("Innovation & Entrepreneurship")}
<h1>E-Cell<br>CMRCET<span>.</span></h1>
<p>The Entrepreneurship Cell of CMR College of Engineering & Technology, Hyderabad.</p>
<div class="actions"><button class="btn hot" id="register">Register for Upcoming Event ${arrow}</button><a class="btn" href="#contact">Contact E-Cell CMRCET ${arrow}</a></div></div>
<a class="down" href="#work"><i>↓</i> Scroll to Explore</a></section>
<div class="strip"><div class="ticker"><div>${ribbon}</div><div aria-hidden="true">${ribbon}</div></div><button class="pause" aria-label="Pause carousel" aria-pressed="false">Ⅱ</button></div>
<section class="work" id="work"><div class="pin"><div class="words">${[1, 2, 3].map((i) => `<strong aria-hidden="${i !== 2}">What We Do</strong>`).join("")}</div>
<div class="story"><p>We bring students together to explore business ideas, build prototypes in the IDEA Lab and pitch to founders and mentors.</p><div class="stats"><div>1000<span>+</span><small>Students Engaged</small></div><div>10<span>+</span><small>Events Hosted</small></div></div><a class="btn" href="#about">About E-Cell ${arrow}</a></div></div></section>
<section class="show"><div class="pin"><h2><i>Past</i> <i>Events</i></h2><div class="rail">${past.map(photo).join("")}</div><a class="btn hot" href="#events">Explore Events ${arrow}</a></div></section>${vision}`;
const about =
  () => `<section class="wrap page">${label("About E-Cell")}${title("Who Are We?")}<p class="lead">We’re CMRCET’s student entrepreneurship community. We connect students across departments with the Centre for Innovation and Entrepreneurship (CIE).</p>
<div class="rows">${[
    [
      "Our Objectives",
      "Help first-time founders identify a real problem, talk to potential users and test whether their idea can become a business.",
    ],
    [
      "AICTE IDEA Lab",
      "Prototype with 3D printers, laser cutters, PCB milling equipment and IoT testing benches. Contact us to plan a first visit.",
    ],
    [
      "Facilities & Incubation",
      "Through the CIE, student teams can explore faculty mentorship, product validation and the MSME Business Incubator.",
    ],
    [
      "I&E Board",
      "The Innovation & Entrepreneurship Board is the student team behind E-Cell and E-Club. Led by the Board Head and General Secretary, members run events, connect student founders with mentors and coordinate outreach, technology and design.",
    ],
  ]
    .map(([a, b]) => `<article><h3>${a}</h3><p>${b}</p></article>`)
    .join(
      "",
    )}</div><a class="btn hot" href="https://cmrcet.ac.in/page/about-cie">Explore CIE ${arrow}</a></section>${vision}`;
const icons = {
  linkedin:
    '<rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v8m4 0v-8m0 4c0-5 6-5 6 0v4M7 6v2"/>',
  github:
    '<path d="M9 22v-4c-4 1-4-2-6-2m12 6v-4q0-1-.7-2C22 15 22 9 19 6q.5-2 0-4l-4 2q-3-1-6 0L5 2q-.5 2 0 4C2 9 2 15 9.7 16L9 18"/>',
  instagram:
    '<rect x="2" y="2" width="20" height="20" rx="6"/><circle cx="12" cy="12" r="4.5"/><circle cx="18" cy="6" r=".6"/>',
};
const card = (
  m,
  i,
) => `<article class="person" style="--tone:${palette[i % palette.length]}"><div class="flip">
<button class="face" aria-label="Show ${escapeText(m.name)} profiles">${
  m.images[0]
    ? `<img alt="" loading="lazy" src="${m.images[0]}">`
    : `<div class="portrait">${star}<strong>${m.name
        .split(" ")
        .slice(0, 2)
        .map((x) => escapeText(x[0]))
        .join("")}</strong></div>`
}
<b>${escapeText(m.name)}</b>${escapeText(m.role)}${m.previous && m.term?" · "+escapeText(m.term):""}<i>↻</i></button>
<div class="face back" inert><button aria-label="Return to portrait">↻</button><h3>${escapeText(m.name)}</h3>${escapeText(m.role)}${m.previous && m.term?" · "+escapeText(m.term):""}<div class="social">${Object.entries(
  icons,
)
  .map(
    ([key, svg]) =>
      `<a ${m[key] ? 'href="' + escapeText(m[key]) + '"' : 'aria-disabled="true"'} aria-label="${key}" title="${key}${m[key] ? "" : " unavailable"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${svg}</svg></a>`,
  )
  .join(
    "",
  )}</div><small>Dimmed profiles are unavailable</small></div></div></article>`;
function councilPage(){
 const previous=council.filter(m=>m.previous);
 const current=council.filter(m=>!m.previous);
 return `<section class="wrap page">${label("I&E Board / 2026")}${title("Council")}
 <div class="team">${current.map(card).join("")}</div>
 <section class="alumni"><h2>Previous Members<span>.</span></h2>
 ${previous.length?`<div class="team">${previous.map(card).join("")}</div>`:"<p>Past council profiles will appear here as they’re added.</p>"}</section></section>`;
}
const pages = {
  home,
  about,
  council: councilPage,
  events: () =>
    shelf +
    `<section class="wrap"><h2>Past Events<span>.</span></h2><div class="gallery">${past.map(photo).join("")}</div></section>`,
  "founders-desk": desk,
  gallery: () =>
    `<section class="wrap page">${label("On campus")}${title("Gallery")}<div class="gallery">${gallery.map(photo).join("") || "<p>New photos coming soon.</p>"}</div></section>`,
  head: () =>
    `<section class="wrap page advisor"><img src="media/0.webp" alt="Dr. B. Premalatha"><article>${label("Faculty Advisor / Head of CIE")}<h2>Dr. B. Premalatha</h2><p>Professor of Electronics & Communication Engineering and Head of the Centre for Innovation and Entrepreneurship at CMRCET.</p><p>With over 20 years in teaching, research and academic leadership, Dr. Premalatha guides student innovators through hackathons, startup development and patent applications. Her research spans antenna systems, microwave engineering and low-power VLSI.</p><div class="actions"><a class="btn hot" href="https://cmrcet.ac.in/page/head-cie">Faculty Profile ${arrow}</a><a class="btn" href="mailto:cie@cmrcet.ac.in">cie@cmrcet.ac.in</a></div></article></section>`,
  contact:
    () => `<section class="wrap page">${label("Contact E-Cell CMRCET")}${title("Get in Touch")}<p class="lead">Have an idea, a partnership in mind or a question about an event? Reach out to the I&E board.</p>
<div class="rows"><a href="mailto:ecell@cmrcet.ac.in">ecell@cmrcet.ac.in ${arrow}</a><a href="https://www.linkedin.com/company/e-cell-cmrcet">LinkedIn ${arrow}</a><a href="https://www.instagram.com/explore/search/keyword/?q=ecell%20cmrcet">Instagram <small>Search E-Cell CMRCET</small>${arrow}</a></div>
<p>CMR College of Engineering & Technology<br>Kandlakoya, Medchal Road, Hyderabad, Telangana 501401</p></section>`,
};
function toggle(open) {
  nav.classList.toggle("visible", open);
  menu.setAttribute("aria-expanded", open);
  menu.textContent = open ? "×" : "☰";
}
menu.onclick = () => toggle(!nav.classList.contains("visible"));
$("header").onclick = (e) => {
  const link = e.target.closest("a");
  if (!link) return;
  toggle(false);
  if (link.hash === location.hash) window.scrollTo(0, 0);
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggle(false);
});
function render() {
  const hash = location.hash.slice(1);
  const route = hash.startsWith("founders-desk/") ? "founders-desk" : hash;
  const page = Object.hasOwn(pages, route) ? route : "home";
  dialog.close();
  document.title = page[0].toUpperCase() + page.slice(1) + " | E-Cell CMRCET";
  nav.innerHTML = Object.keys(pages)
    .map(
      (k) =>
        `<a href="#${k}" ${page === k ? 'aria-current="page"' : ""}>${k === "founders-desk" ? "Founder’s Desk" : k}</a>`,
    )
    .join("");
  main.innerHTML = pages[page]();
  if (page === "founders-desk") setupDesk();
  if (page === "events") {
    if (events.length) setupShelf();
    else
      $(".library").innerHTML =
        "<h1>Upcoming events<span>.</span></h1><p>Registration is currently closed.</p>";
  }
  if (page === "home") {
    if (!past.length) $(".show").hidden = true;
    $(".pause").onclick=event=>{
      const paused=$(".strip").classList.toggle("paused");
      event.currentTarget.setAttribute("aria-pressed",paused);
      event.currentTarget.setAttribute("aria-label",paused?"Resume carousel":"Pause carousel");
      event.currentTarget.textContent=paused?"▶":"Ⅱ";
    };
    $("#register").onclick = async () => {
      const button = $("#register");
      button.disabled = true;
      await refresh(false, true);
      if (button.isConnected && events.length) openEvent(0, null, true);
    };
    $("#register").disabled = !events.length;
    if (!events.length) $("#register").textContent = "Registration closed";
  }
  if (hash === "work") $("#work").scrollIntoView();
  else window.scrollTo(0, 0);
  motion();
}
main.addEventListener("click", (e) => {
  const p = e.target.closest("[data-photo]");
  if (p) {
    const item = [...gallery, ...past].find(
      (entry) => entry.id === p.dataset.photo,
    );
    if (item) openPhoto(item);
  }
  const f = e.target.closest(".person button")?.closest(".flip");
  if (f) {
    const active = f.classList.toggle("turned");
    f.firstElementChild.inert = active;
    f.lastElementChild.inert = !active;
    f.querySelector(active ? ".back button" : ".face").focus({
      preventScroll: true,
    });
  }
});
const clamp = (x) => Math.max(0, Math.min(1, x));
function motion() {
  if (!$(".work") || matchMedia("(prefers-reduced-motion:reduce)").matches)
    return;
  const h = innerHeight;
  const w = $(".work").getBoundingClientRect(),
    s = $(".show").getBoundingClientRect();
  if (w.top < h && w.bottom >= 0) {
    const t = clamp(-w.top / (w.height - h));
    document.querySelectorAll(".words strong").forEach((el, i) => {
      el.style.transform = `translate(${(i === 1 ? -1 : 1) * clamp(w.top / h) * 100}%,${(1 - i) * clamp(t * 3.6) * 100}%) scale(${1 - 0.62 * clamp((t - 0.28) * 4)})`;
    });
    $(".words").style.transform =
      "translateY(" + -25 * clamp((t - 0.28) * 4) + "svh)";
    $(".story").style.clipPath =
      "inset(0 0 " + (100 - 100 * clamp((t - 0.4) * 3.2)) + "% 0)";
  }
  if (past.length && s.top < h && s.bottom >= 0) {
    const t = clamp(-s.top / (s.height - h)),
      rail = $(".rail");
    rail.style.transform =
      "translateX(" +
      (innerWidth * 0.5 -
        rail.children[0].offsetWidth / 2 -
        (rail.scrollWidth - rail.children[0].offsetWidth) * t) +
      "px)";
    const reveal=clamp(1-s.top/(h*.67));
    $(".show h2").style.setProperty("--reveal", reveal);
  }
}
const dynamicPages = [
  "#events",
  "#founders-desk/blogs",
  "#gallery",
  "#council",
];
let revision = "";
let requestNumber = 0;
async function refresh(navigation = false, force = false) {
  const request = ++requestNumber;
  try {
    const response = await fetch("/api/admin", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error();
    const site = await response.json();
    if (request !== requestNumber || dialog.open) return;
    const signature = JSON.stringify(site);
    if (!navigation && !force && signature === revision) return;
    revision = signature;
    council = site.council;
    gallery = site.gallery;
    past = site.past;
    if ($(".rail") && !navigation) {
      $(".rail").innerHTML = past.map(photo).join("");
      $(".show").hidden = !past.length;
      motion();
    }
    events.splice(
      0,
      events.length,
      ...site.events.map((event) => {
        const safe = { ...event };
        for (const key of ["title", "description", "venue", "when", "type"])
          safe[key] = escapeText(event[key]);
        return safe;
      }),
    );
    posts.splice(
      0,
      posts.length,
      ...site.posts.map((post) => ({
        ...post,
        paragraphs: post.body.split(/\n\s*\n/),
      })),
    );
  } catch {
    if (request !== requestNumber) return;
    if (!revision) events.length = 0;
  }
  if (navigation || dynamicPages.includes(location.hash)) render();
  else if ($("#register")) {
    $("#register").disabled = !events.length;
    $("#register").innerHTML = events.length
      ? "Register for Upcoming Event " + arrow
      : "Registration closed";
  }
}
window.addEventListener("hashchange", () => {
  dialog.close();
  if ([...dynamicPages, "#home", "", "#work"].includes(location.hash))
    refresh(true);
  else {
    requestNumber++;
    render();
  }
});
setInterval(() => {
  if (
    !document.hidden &&
    !dialog.open &&
    (dynamicPages.includes(location.hash) || $(".rail"))
  )
    refresh();
}, 30000);
window.addEventListener("scroll", motion, { passive: true });
window.addEventListener("resize", motion);
if (dynamicPages.includes(location.hash)) refresh(true);
else {
  render();
  if ($("#register")) {
    $("#register").disabled = true;
    refresh();
  }
}
