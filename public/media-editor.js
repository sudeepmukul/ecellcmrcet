import { escapeText as esc } from "./forms.js";

export const collections = {
  Council: { kind: "council", singular: "member", action: "Add member +" },
  Gallery: { kind: "gallery", singular: "photo", action: "Upload photos +" },
  "Past Events": {
    kind: "past",
    singular: "past event",
    action: "Add past event +",
  },
};

export function mediaList(tab, items, bar, button) {
  const config = collections[tab];
  return (
    bar(tab, button(config.action, "new", "", "primary")) +
    (tab === "Council"
      ? "<p>The first two current profiles appear as large cards. Display position controls the order.</p>"
      : "") +
    (items
      .map(
        (item) => `<div class="row media-row">
      ${item.images.length ? `<img src="${item.images[0]}" loading="lazy" alt="">` : '<b class="no-photo">I&E</b>'}
      <div class="media-copy"><h3>${esc(item.name || item.title)}</h3>
      <small>${item.role ? esc((item.previous?"Previous · "+(item.term||"")+" · ":"")+item.position + " · " + item.role) : esc([item.date, item.images.length + " photo" + (item.images.length > 1 ? "s" : "")].filter(Boolean).join(" · "))}</small></div>
      <div class="actions">${button("Edit", "edit", item.id)}${button("Remove", "deleteMedia", item.id)}</div>
    </div>`,
      )
      .join("") || "<p>No entries yet.</p>")
  );
}

async function compress(file, portrait) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Choose a JPG, PNG or WebP image.");
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(
    1,
    (portrait ? 1000 : 1800) / Math.max(image.width, image.height),
  );
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const encoded = canvas.toDataURL("image/jpeg", 0.85);
  if (encoded.length > 3000000) throw new Error("Choose a smaller photo.");
  return encoded;
}

export function mediaEditor(
  tab,
  item,
  items,
  { panel, field, button, bar, notice, markDirty },
) {
  const { kind, singular } = collections[tab];
  const portrait = kind === "council";
  const single = portrait || (kind === "gallery" && item.id);
  const images = (item.images || []).map((url) => ({ url }));
  const nextPosition =
    1 + Math.max(0, ...items.map((entry) => entry.position || 0));
  panel.innerHTML =
    bar((item.id ? "Edit " : "Add ") + singular, button("Cancel", "cancel")) +
    `
  <form id="editor">
    ${
      portrait
        ? `
    ${field("Full name", "name", item.name, "text", 80)}
    ${field("Role", "role", item.role, "text", 100)}
    <label>Membership<select name="membership"><option value="current">Current Member</option><option value="previous" ${item.previous?"selected":""}>Previous Member</option></select></label>
    <label>Board Term (optional)<input name="term" maxlength="25" value="${esc(item.term)}" placeholder="2025–26"></label>
    <label>Display position<input type="number" name="position" min="1" max="9999" required value="${item.position || nextPosition}"></label>
    ${["LinkedIn", "GitHub", "Instagram"].map((label) => `<label>${label} profile (optional)<input type="url" name="${label.toLowerCase()}" placeholder="https://${label.toLowerCase()}.com/…" value="${esc(item[label.toLowerCase()])}" maxlength="500"></label>`).join("")}`
        : field(
            kind === "gallery" ? "Caption" : "Event name",
            "title",
            item.title,
            "text",
            120,
          )
    }
    ${
      kind === "past"
        ? `<label>Event date<input type="date" name="date" value="${esc(item.date)}"></label>
      <label>Highlights<textarea name="description" maxlength="3000">${esc(item.description)}</textarea></label>`
        : ""
    }
    <label>${portrait ? "Portrait (optional)" : single ? "Replace photo" : "Photos"}<input id="files" type="file" accept="image/jpeg,image/png,image/webp" ${single ? "" : "multiple"}></label>
    <small>JPG, PNG or WebP. ${single ? "Selecting a photo replaces the current one." : kind === "past" ? "The first image is the cover. Add up to 20 photos." : "Upload up to 20 photos with this caption. You can edit each caption later."}</small>
    <div class="previews"></div>
    <button class="primary">Save changes</button>
  </form>`;
  const input = panel.querySelector("#files"),
    previews = panel.querySelector(".previews");
  let preparing = false;
  function draw() {
    previews.replaceChildren();
    images.forEach((image, i) => {
      const tile = document.createElement("div");
      tile.innerHTML = `<img alt="Preview ${i + 1}"><button type="button">Remove photo</button>`;
      tile.querySelector("img").src = image.preview || image.url;
      tile.querySelector("button").onclick = () => {
        images.splice(i, 1);
        markDirty();
        draw();
      };
      if (i && kind === "past") {
        const cover = document.createElement("button");
        cover.type = "button";
        cover.textContent = "Make cover";
        cover.onclick = () => {
          images.unshift(...images.splice(i, 1));
          markDirty();
          draw();
        };
        tile.append(cover);
      }
      previews.append(tile);
    });
  }
  draw();
  input.onchange = async () => {
    const files = Array.from(input.files);
    if (!files.length) return;
    input.disabled = true;
    preparing = true;
    try {
      if (!single && files.length + images.length > 20)
        throw new Error("Select up to 20 photos at a time.");
      const batch = [];
      for (const file of files) {
        notice.textContent =
          "Preparing photo " + (batch.length + 1) + " of " + files.length + "…";
        batch.push({ preview: await compress(file, portrait) });
      }
      if (!panel.contains(input)) return;
      if (single) images.length = 0;
      images.push(...batch);
      markDirty();
      draw();
      notice.textContent = "";
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      input.value = "";
      input.disabled = false;
      preparing = false;
    }
  };
  return async (request, data) => {
    if (preparing) throw new Error("Wait for the previews to finish loading.");
    if (!portrait && !images.length)
      throw new Error("Select at least one photo.");
    if (portrait) {data.position = Number(data.position);data.previous=data.membership==="previous";}
    input.disabled = true;
    try {
      for (const [i, image] of images.entries()) {
        if (image.url) continue;
        notice.textContent =
          "Uploading photo " + (i + 1) + " of " + images.length + "…";
        const result = await request("uploadImage", {
          image: image.preview.split(",")[1],
        });
        image.url = result.url;
      }
      await request("save", {
        ...data,
        kind,
        id: item.id,
        version: item.version,
        images: images.map((image) => image.url),
      });
    } finally {
      input.disabled = false;
    }
  };
}
