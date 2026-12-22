import { events } from "./data.js";
import { question } from "./forms.js";
const $ = (s) => document.querySelector(s);
const modal = $("dialog");
const reduced = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
const index = (n) => ((n % events.length) + events.length) % events.length;
const art = (i) =>
  `<svg viewBox="0 0 200 160" aria-hidden="true">${Array.from(
    { length: 15 },
    (_, j) =>
      [
        `<path d="M${j * 6} 150L100 ${j * 9 + 5}L${200 - j * 6} 150Z"/>`,
        `<rect x="${j * 4 + 8}" y="${j * 4 + 8}" width="${184 - j * 8}" height="${144 - j * 8}" transform="rotate(${j * 6} 100 80)"/>`,
        `<ellipse cx="100" cy="80" rx="90" ry="30" transform="rotate(${j * 12} 100 80)"/>`,
        `<path d="M0 ${j * 6 + 60}L100 ${j * 6 + 10}V${j * 6 + 70}L200 ${j * 6 + 20}"/>`,
        `<circle cx="${30 + 10 * j}" cy="${80 + Math.sin(j * 0.45) * 40}" r="30"/>`,
      ][i % 5],
  ).join("")}</svg>`;
const cover = (i) =>
  `<div class="cover" style="--color:${events[i].color}"><small>CMRCET &nbsp; / &nbsp; I&E &nbsp; &nbsp; VOL. 0${i + 1}</small><strong>${events[i].title.replace(" of ", " of<br>")}</strong>${art(i)}<small>${events[i].type} &nbsp; ↗</small></div>`;
export const shelf = `<section class="library" tabindex="0"><h1>Upcoming Events<span>.</span></h1>
<div class="shelf" role="region" aria-label="Event books"></div>
<div class="controls"><button aria-label="Previous event">←</button><div aria-live="polite" id="caption"></div><button aria-label="Next event">→</button></div>
<button id="open" class="btn hot">Open Event ↗</button></section>`;
export function setupShelf() {
  let current = 0,
    start = null,
    drag = false,
    last = 0;
  const row = $(".shelf");
  function build(n) {
    const b = document.createElement("button"),
      i = index(n);
    b.className = "book";
    b.dataset.n = n;
    b.style.setProperty("--color", events[i].color);
    b.setAttribute("aria-label", events[i].title);
    b.innerHTML = `<div class="spine">0${i + 1} <b>${events[i].title}</b> I&E</div>${cover(i)}`;
    b.onclick = () => {
      if (!drag) n === current ? open() : select(n);
    };
    row.append(b);
    return b;
  }
  function select(n) {
    current = n;
    const i = index(n);
    for (const el of [...row.children])
      if (Math.abs(+el.dataset.n - n) > 14) el.remove();
    for (let d = -14; d <= 14; d++) {
      const el =
        row.querySelector('[data-n="' + (n + d) + '"]') || build(n + d);
      el.style.setProperty("--d", d);
      el.style.setProperty("--side", Math.sign(d));
      el.classList.toggle("active", !d);
      el.tabIndex = d ? -1 : 0;
    }
    $("#caption").innerHTML =
      `<small>${i + 1} / ${events.length} &nbsp; · &nbsp; ${events[i].type}</small><h3>${events[i].title}</h3>`;
    if (!reduced())
      $("#caption").animate({ transform: ["translateY(30%)", "none"] }, 350);
  }
  const open = () => openEvent(index(current), $(".active"));
  row.parentElement
    .querySelectorAll(".controls button")
    .forEach((button, i) => {
      const step = () => select(current + (i ? 1 : -1));
      let tapped = -Infinity;
      button.onpointerup = (e) => {
        if (e.pointerType !== "touch" || !e.isPrimary) return;
        if (document.elementFromPoint(e.clientX, e.clientY) !== button) return;
        tapped = performance.now();
        step();
      };
      button.onclick = (e) => {
        if (!e.detail || performance.now() - tapped > 500) step();
      };
    });
  $("#open").onclick = open;
  row.parentElement.onkeydown = (e) => {
    if (e.key === "Enter" && e.target === row.parentElement) {
      open();
      return;
    }
    if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
      e.preventDefault();
      select(current + (e.key === "ArrowLeft" ? -1 : 1));
      $(".active").focus({ preventScroll: true });
    }
  };
  row.onwheel = (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      if (Date.now() - last > 300) {
        select(current + Math.sign(e.deltaX));
        last = Date.now();
      }
    }
  };
  row.onpointerdown = (e) => {
    start = e.clientX;
    drag = false;
  };
  row.onpointermove = (e) => {
    if (start !== null && Math.abs(e.clientX - start) > 44) {
      drag = true;
      row.setPointerCapture(e.pointerId);
      select(current + Math.sign(start - e.clientX));
      start = e.clientX;
    }
  };
  row.onpointerup = row.onpointercancel = () => {
    start = null;
    setTimeout(() => {
      drag = false;
    }, 100);
  };
  select(0);
}
export function openEvent(i, book, direct = false) {
  const event = events[i];
  const rect = book?.getBoundingClientRect();
  modal.className = "details";
  modal.innerHTML = `<button class="close" aria-label="Close">×</button>${cover(i)}
 <article><div class="label">I&E / ${event.type}</div><h2 id="detail">${event.title}</h2>
 <p>${event.description}</p><b>${event.when} · ${event.venue}</b>
 <div id="signup"><button class="btn hot">Register ↗</button></div></article>`;
  modal.showModal();
  modal.scrollTop = 0;
  const from = rect
    ? `inset(${rect.top}px ${innerWidth - rect.right}px ${innerHeight - rect.bottom}px ${rect.left}px)`
    : "inset(48% 48% 48% 48%)";
  const frames = [
    { clipPath: from, transform: "rotate(-4deg)" },
    { clipPath: "inset(0px 0px 0px 0px)", transform: "rotate(0deg)" },
  ];
  const animate = (direction) =>
    modal.animate(frames, {
      duration: reduced() ? 1 : 550,
      easing: "cubic-bezier(.76,0,.18,1)",
      direction,
    });
  animate("normal");
  if (!reduced()) {
    $(".details .cover").animate(
      { clipPath: ["circle(0%)", "circle(80%)"] },
      { duration: 750, delay: 250, fill: "backwards" },
    );
    $(".details article").animate(
      { transform: ["translateY(80px)", "none"] },
      650,
    );
  }
  $(".close").onclick = () =>
    animate("reverse").finished.then(() => modal.close());
  const box = $("#signup");
  function form() {
    box.innerHTML = `<form>${direct ? `<label>Event<select>${events.map((ev, j) => `<option value="${j}" ${i === j ? "selected" : ""}>${ev.title}</option>`).join("")}</select></label>` : ""}
  <label>Full name<input required minlength="2" maxlength="100" name="name" autocomplete="name"></label>
  <label>Email<input required type="email" maxlength="150" name="email" autocomplete="email"></label>
  <label>Roll number<input required pattern="[A-Za-z0-9\\-]{3,25}" name="roll" maxlength="25"></label>
  ${event.fields.map(question).join("")}
  <small>We store these details for event registration.</small>
  <button class="btn hot">Confirm Registration ↗</button><b role="status"></b></form>`;
    if (direct)
      box.querySelector("select").onchange = (e) => {
        const values = new FormData(box.querySelector("form"));
        openEvent(+e.target.value, null, true);
        for (const [key, val] of values)
          if (["name", "email", "roll"].includes(key))
            $("form").elements.namedItem(key).value = val;
      };
    else box.querySelector("input").focus();
    box.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.target));
      const btn = e.target.querySelector("button"),
        status = e.target.querySelector("[role=status]");
      btn.disabled = true;
      try {
        const r = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...data,
            event: event.id,
            version: event.version,
          }),
        });
        if (r.status === 201)
          box.innerHTML =
            '<h3 role="status">Registered for ' + event.title + ".</h3>";
        else
          status.textContent =
            r.status === 409
              ? "This email or roll number is already registered for this event."
              : r.status === 412
                ? "The form changed. Refresh to load the latest questions."
                : r.status === 400
                  ? "Check your name, email and roll number."
                  : "Could not save. Please try again.";
      } catch {
        status.textContent = "Unable to connect. Please try again.";
      } finally {
        btn.disabled = false;
      }
    };
  }
  if (direct) form();
  else $("#signup button").onclick = form;
}
