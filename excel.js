import writeExcelFile from "write-excel-file/node";

function sheet(name, headers, rows) {
  const header = headers.map((value) => ({
    value,
    fontWeight: "bold",
    color: "#FFFFFF",
    backgroundColor: "#27201C",
  }));
  const data = rows.map((row) =>
    row.map((value) => ({
      value: String(value ?? ""),
      type: String,
      wrap: true,
    })),
  );
  return {
    sheet: name,
    stickyRowsCount: 1,
    columns: headers.map((title) => ({
      width: Math.max(22, Math.min(48, title.length + 6)),
    })),
    data: [header, ...data],
  };
}

export async function workbook(
  { events, posts, rows, council, gallery, past },
  eventId,
) {
  const selected = events.filter((event) => !eventId || event.id === eventId);
  const sheets = [];
  if (!eventId) {
    const links = (item) =>
      item.images
        .map((path) => "https://ecellcmrcet.vercel.app" + path)
        .join("\n");
    sheets.push(
      sheet(
        "Council",
        [
          "Position",
          "Name",
          "Role","Membership","Board Term",
          "Photo",
          "LinkedIn",
          "GitHub",
          "Instagram",
        ],
        council.map((m) => [
          m.position,
          m.name,
          m.role,m.previous?"Previous":"Current",m.term,
          links(m),
          m.linkedin,
          m.github,
          m.instagram,
        ]),
      ),
    );
    sheets.push(
      sheet(
        "Gallery",
        ["Caption", "Image"],
        gallery.map((g) => [g.title, links(g)]),
      ),
    );
    sheets.push(
      sheet(
        "Past events",
        ["Event", "Date", "Description", "Images"],
        past.map((e) => [e.title, e.date, e.description, links(e)]),
      ),
    );
    sheets.push(
      sheet(
        "Events",
        [
          "Event",
          "Type",
          "Date",
          "Venue",
          "Status",
          "Description",
          "Registrations",
        ],
        events.map((e) => [
          e.title,
          e.type,
          e.when,
          e.venue,
          e.archived ? "Archived" : "Open",
          e.description,
          rows.filter((r) => r.event === e.id).length,
        ]),
      ),
    );
    sheets.push(
      sheet(
        "Blogs",
        ["Title", "Author", "Publish time (UTC)", "Status", "Article"],
        posts.map((p) => [
          p.title,
          p.author,
          p.date,
          !p.date
            ? "Draft"
            : Date.parse(p.date) > Date.now()
              ? "Scheduled"
              : "Published",
          p.body,
        ]),
      ),
    );
    sheets.push(
      sheet(
        "Forms",
        ["Event", "Question", "Type", "Required", "Options"],
        events.flatMap((e) =>
          e.fields.map((f) => [
            e.title,
            f.label,
            f.type,
            f.required ? "Yes" : "No",
            f.options.join(", "),
          ]),
        ),
      ),
    );
  }
  for (const [i, event] of selected.entries()) {
    const entries = rows.filter((row) => row.event === event.id);
    const labels = [
      ...new Set([
        ...event.fields.map((f) => f.label),
        ...entries.flatMap((row) => Object.keys(row.answers)),
      ]),
    ];
    const name = i + 1 + " " + event.title.replace(/[\\/:*?\[\]']/g, " ");
    sheets.push(
      sheet(
        name.slice(0, 31),
        [
          "Event",
          "Name",
          "Email",
          "Roll number",
          "Registered (UTC)",
          ...labels,
        ],
        entries.map((r) => [
          event.title,
          r.name,
          r.email,
          r.roll,
          r.created,
          ...labels.map((label) =>
            Object.hasOwn(r.answers, label) ? r.answers[label] : "",
          ),
        ]),
      ),
    );
  }
  return writeExcelFile(sheets).toBuffer();
}
