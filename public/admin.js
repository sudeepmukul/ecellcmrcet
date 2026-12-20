import { escapeText as esc } from "./forms.js";
import { collections, mediaEditor, mediaList } from "./media-editor.js";
let saveMedia;

const $ = (selector) => document.querySelector(selector);
const panel = $("#panel"),
  notice = $("#notice"),
  nav = $("nav");
const activation = new URLSearchParams(location.hash.slice(1));
if (location.hash) history.replaceState(null, "", location.pathname);
const dateText = (value) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
const field = (label, name, value = "", type = "text", max = 150) =>
  `<label>${label}<input name="${name}" type="${type}" maxlength="${max}" required value="${esc(value)}"></label>`;
const button = (name, action, id = "", style = "") =>
  `<button type="button" class="${style}" data-action="${action}" data-id="${esc(id)}">${name}</button>`;
const bar = (title, controls = "") =>
  `<div class="bar"><h1>${title}<span>.</span></h1><div class="actions">${controls}</div></div>`;
let state,
  tab = "Blogs",
  selected = "",
  editing,
  dirty = false;
function discard() {
  return !dirty || confirm("Discard your unsaved changes?");
}
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
panel.oninput = () => {
  if ($("#editor")) dirty = true;
};

async function request(action, values = {}) {
  const response = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...values, action }),
  });
  if (action === "export" && response.ok) return response.blob();
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && !$("#editor") && !$("#login")) login();
    throw new Error(result.message || "Request failed.");
  }
  return result;
}

async function run(task) {
  notice.textContent = "";
  const controls = [...document.querySelectorAll("button")];
  controls.forEach((el) => (el.disabled = true));
  try {
    await task();
  } catch (error) {
    notice.textContent = error.message;
    notice.scrollIntoView({ block: "nearest" });
  } finally {
    controls.forEach((el) => (el.disabled = false));
  }
}
function login() {
  state = null;
  $("#logout").hidden = true;
  nav.innerHTML = "";
  const setup = activation.has("code");
  panel.innerHTML = `<form id="login" class="login"><h1>${setup ? "Set your password" : "Member login"}<span>.</span></h1>
    ${field("Email", "email", activation.get("email") || "", "email")}
    <label>Password<input type="password" name="password" minlength="12" maxlength="256" autocomplete="${setup ? "new-password" : "current-password"}" required></label>
    <p>${setup ? "Choose at least 12 characters." : "Access is by invitation from the E-Cell administrator."}</p>
    <button class="primary">${setup ? "Activate account" : "Sign in"} ↗</button></form>`;
}

async function dashboard(message = "") {
  state = await request("dashboard");
  $("#logout").hidden = false;
  dirty = false;
  editing = null;
  const tabs = [
    "Blogs",
    "Events",
    "Registrations",
    ...Object.keys(collections),
  ];
  if (state.members) tabs.push("Members");
  if (!tabs.includes(tab)) tab = "Blogs";
  nav.innerHTML = tabs
    .map((name) => button(name, "tab", name, tab === name ? "current" : ""))
    .join("");
  notice.textContent = message;
  if (tab === "Members") members();
  else if (collections[tab])
    panel.innerHTML = mediaList(tab, state[collections[tab].kind], bar, button);
  else if (tab === "Registrations") registrations();
  else list();
  window.scrollTo(0, 0);
}

function list() {
  const blog = tab === "Blogs";
  const items = blog ? state.posts.slice().reverse() : state.events;
  panel.innerHTML =
    bar(
      tab,
      button(blog ? "Write a blog +" : "Add event +", "new", "", "primary"),
    ) +
    (items
      .map((item) => {
        const status = blog
          ? !item.date
            ? "Draft"
            : (Date.parse(item.date) > Date.now()
                ? "Scheduled · "
                : "Published · ") +
              dateText(item.date) +
              " IST"
          : (item.archived ? "Archived" : item.when) +
            " · " +
            state.rows.filter((row) => row.event === item.id).length +
            " registrations";
        return `<div class="row"><div><h3>${esc(item.title)}</h3><small>${blog ? esc(item.author) + " · " : ""}${esc(status)}</small></div>
        <div class="actions">${button("Edit", "edit", item.id)}${blog ? "" : button("Responses", "responses", item.id) + button(item.archived ? "Restore" : "Remove", "archive", item.id)}</div></div>`;
      })
      .join("") ||
      "<p>Your first article can be saved as a draft, scheduled or published immediately.</p>");
}

function edit(item = {}) {
  dirty = false;
  editing = item;
  if (collections[tab]) {
    saveMedia = mediaEditor(tab, item, state[collections[tab].kind], {
      panel,
      field,
      button,
      bar,
      notice,
      markDirty: () => {
        dirty = true;
      },
    });
    window.scrollTo(0, 0);
    return;
  }
  const blog = tab === "Blogs";
  const timing = item.date
    ? new Date(Date.parse(item.date) + 330 * 60000).toISOString().slice(0, 16)
    : "";
  panel.innerHTML =
    bar(blog ? "Blog editor" : "Event editor", button("Cancel", "cancel")) +
    `<form id="editor">
    ${field("Title", "title", item.title, "text", blog ? 160 : 60)}
    ${
      blog
        ? `
      ${field("Author", "author", item.author, "text", 90)}
      <label>Article<textarea required name="body" maxlength="30000" placeholder="Leave a blank line between paragraphs.">${esc(item.body)}</textarea></label>
      <label>Schedule for (India time)<input type="datetime-local" name="time" value="${timing}"></label>
      <div class="actions"><button value="draft">${item.date ? "Move to draft" : "Save draft"}</button>
      <button value="schedule" class="dark">Schedule</button><button class="primary" value="publish">Publish now ↗</button></div>`
        : `${field("Event type", "type", item.type, "text", 40)}
      ${field("Date and time", "when", item.when, "text", 100)}
      ${field("Venue", "venue", item.venue, "text", 160)}
      ${field("Book colour", "color", item.color || "#ff6129", "color")}
      <label>Description<textarea name="description" maxlength="3000" required>${esc(item.description)}</textarea></label>
      <h2>Registration form</h2>
      <p>Full name, email and roll number are required for every registration.</p>
      <div id="questions"></div><div class="actions">${button("Add question +", "question")}
      <button class="primary">Save event ↗</button></div>`
    }
    </form>`;
  if (!blog) item.fields?.forEach(addQuestion);
  window.scrollTo(0, 0);
}
function addQuestion(q = {}) {
  const row = document.createElement("fieldset");
  const choices = {
    text: "Short answer",
    textarea: "Long answer",
    number: "Number",
    select: "Dropdown",
    checkbox: "Checkbox",
    tel: "Phone",
  };
  row.innerHTML =
    field("Question", "label", q.label, "text", 100) +
    `<label>Answer type<select name="typeChoice">
    ${Object.entries(choices)
      .map(
        ([value, name]) =>
          `<option value="${value}" ${q.type === value ? "selected" : ""}>${name}</option>`,
      )
      .join("")}</select></label>
    <div class="options"><label>Options, one per line<textarea maxlength="6000" name="choices">${esc(q.options?.join("\n"))}</textarea></label></div>
    <label class="check"><input type="checkbox" name="required" ${q.required ? "checked" : ""}>Required</label>
    ${button("Remove question", "deleteQuestion")}`;
  const type = row.querySelector("select");
  type.onchange = () =>
    (row.querySelector(".options").hidden = type.value !== "select");
  type.onchange();
  $("#questions").append(row);
}

function registrations() {
  const rows = state.rows.filter((row) => !selected || row.event === selected);
  const labels = [...new Set(rows.flatMap((r) => Object.keys(r.answers)))];
  panel.innerHTML =
    bar(
      "Registrations",
      button("Refresh", "cancel") +
        button("Export all data (.xlsx)", "all", "", "primary"),
    ) +
    `<div class="row"><select aria-label="Filter by event" id="filter"><option value="">All events</option>
    ${state.events.map((e) => `<option value="${e.id}" ${selected === e.id ? "selected" : ""}>${esc(e.title)}${e.archived ? " (archived)" : ""}</option>`).join("")}</select>
    <b>${rows.length} responses</b>${selected ? button("Export event (.xlsx)", "export") : ""}</div>
    <div class="table"><table><thead><tr>${["Event", "Name", "Email", "Roll number", "Received (IST)", ...labels].map((h) => "<th>" + esc(h) + "</th>").join("")}</tr></thead>
    <tbody>${rows.map((row) => "<tr>" + [state.events.find((e) => e.id === row.event)?.title, row.name, row.email, row.roll, dateText(row.created), ...labels.map((l) => (Object.hasOwn(row.answers, l) ? row.answers[l] : ""))].map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
  $("#filter").onchange = (e) => {
    selected = e.target.value;
    registrations();
  };
}

function members() {
  panel.innerHTML =
    bar("Members") +
    `<form id="invite">${field("Member email", "email", "", "email")}
  <button class="primary">Create invitation</button>
  <p>Share the one-time link privately. It expires after 24 hours. Members can manage site content and registrations.</p></form>
  <div id="link"></div>` +
    state.members
      .map(
        (
          m,
        ) => `<div class="row"><div>${esc(m.email)}<small>${m.active ? "Active" : "Invited"}</small></div>
  ${button(m.active ? "Password reset link" : "New invitation", "invite", m.email)}${button("Revoke access", "remove", m.email)}</div>`,
      )
      .join("");
}

async function invite(email) {
  const result = await request("invite", { email });
  await dashboard();
  const url = new URL(location.pathname, location.origin);
  url.hash = new URLSearchParams(result);
  $("#link").innerHTML =
    "<label>Private setup link<input readonly></label>" +
    button("Copy link", "copy");
  $("#link input").value = url.href;
}

$("#logout").onclick = () =>
  run(async () => {
    if (!discard()) return;
    await request("logout");
    dirty = false;
    login();
  });
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const { action, id } = el.dataset;
  run(async () => {
    if (action === "copy") {
      await navigator.clipboard.writeText($("#link input").value);
      notice.textContent = "Link copied.";
      return;
    }
    if (action === "question") {
      addQuestion();
      dirty = true;
      return;
    }
    if (action === "deleteQuestion") {
      el.closest("fieldset").remove();
      dirty = true;
      return;
    }
    if (!discard()) return;
    if (action === "tab") {
      tab = id;
      selected = "";
      return dashboard();
    }
    if (action === "cancel") return dashboard();
    if (action === "responses") {
      tab = "Registrations";
      selected = id;
      return dashboard();
    }
    if (action === "new") return edit();
    if (collections[tab] && (action === "edit" || action === "deleteMedia")) {
      const { kind } = collections[tab];
      const item = state[kind].find((entry) => entry.id === id);
      if (action === "edit") return edit(item);
      if (!confirm("Remove " + (item.name || item.title) + " from the site?"))
        return;
      await request("deleteMedia", { kind, id, version: item.version });
      return dashboard("Removed from the site.");
    }
    if (action === "edit")
      return edit(
        [...state.posts, ...state.events].find((item) => item.id === id),
      );
    if (action === "archive") {
      const event = state.events.find((item) => item.id === id);
      if (
        !event.archived &&
        !confirm(
          "Remove this event from the site? Responses will remain available.",
        )
      )
        return;
      await request("archive", {
        kind: "event",
        id,
        version: event.version,
        archived: !event.archived,
      });
      return dashboard();
    }
    if (action === "invite") return invite(id);
    if (action === "remove" && confirm("Revoke access for " + id + "?")) {
      await request("remove", { email: id });
      return dashboard();
    }
    if (action === "all" || action === "export") {
      const blob = await request("export", {
        event: action === "export" ? selected : "",
      });
      const link = document.createElement("a");
      link.download =
        "ecell-" + new Date().toISOString().slice(0, 10) + ".xlsx";
      link.href = URL.createObjectURL(blob);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    }
  });
});

panel.onsubmit = (e) => {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  run(async () => {
    if (form.id === "login") {
      const code = activation.get("code");
      await request(code ? "activate" : "login", { ...data, code });
      activation.delete("code");
      activation.delete("email");
      return dashboard();
    }
    if (form.id === "invite") return invite(data.email);
    if (collections[tab]) {
      await saveMedia(request, data);
      dirty = false;
      return dashboard("Changes saved.");
    }
    const save = {
      id: editing.id,
      version: editing.version,
      title: data.title,
    };
    if (tab === "Blogs") {
      const mode = e.submitter?.value || "draft";
      let date = null;
      if (mode === "publish") date = new Date().toISOString();
      if (mode === "schedule") {
        date = new Date(data.time + ":00+05:30");
        if (!(date.getTime() > Date.now()))
          throw new Error("Choose a future date and time in IST.");
      }
      await request("save", {
        ...save,
        kind: "post",
        author: data.author,
        body: data.body,
        date,
      });
    } else {
      const fields = [...form.querySelectorAll("fieldset")].map((row) => ({
        label: row.elements.label.value,
        type: row.elements.typeChoice.value,
        required: row.elements.required.checked,
        options: row.elements.choices.value
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      }));
      await request("save", {
        ...save,
        kind: "event",
        type: data.type,
        when: data.when,
        venue: data.venue,
        description: data.description,
        color: data.color,
        fields,
      });
    }
    dirty = false;
    await dashboard("Changes saved.");
  });
};
if (activation.has("code")) login();
else run(() => dashboard());
