# E-Cell CMRCET

Use Node 22.14 or newer with built-in SQLite. Run `npm start` and open http://localhost:3000. Run `npm test` to exercise local registration against a temporary database.

## Registration

The Node server handles POST /api/register. Registrations are unique per event by email and roll number. Submissions are stored in registrations.sqlite outside public/. To review entries, open the file with a SQLite viewer and select the registrations table. The site provides on-screen confirmation only.

On Vercel, connect a private Blob store to the project so the registration function can access it through `BLOB_READ_WRITE_TOKEN`. Each event has one JSON file under `registrations/` in that store. Organizers with storage access can download entries from the Vercel dashboard. Local SQLite entries stay on the local machine.

## Content

- Edit public/data.js for event copy, dates, location and team. Keep each event ID stable across edits. To replace a portrait or enable profile icons, add a third item to the member array, for example `{photo:"media/member.webp",linkedin:"https://...",github:"https://...",instagram:"https://..."}`.
- Event descriptions and campus location are drafts. Confirm with organizers before publishing. Replace the Instagram search URL in public/app.js with the verified handle.
- The past-event captions describe the CIE photos. Replace these captions and photos as a set once the official event archive is available.

## Credits

[CMRCET CIE](https://cmrcet.ac.in/page/about-cie) describes the lab facilities and incubation resources. The advisor information and campus photographs come from the [Head of CIE page](https://cmrcet.ac.in/page/head-cie). Check reuse permissions before a public launch. The [E-Cell CMRCET board announcement](https://www.linkedin.com/company/e-cell-cmrcet) and organizer input supplied the council roster.

Figtree is locally hosted under the SIL Open Font License in public/media/license.txt. The shuttle illustration was generated for this site. Scroll interactions were independently implemented with inspiration from [WonJyou](https://github.com/Animmaster/Scroll-Animation-WonJyou) and [Show-case-effect](https://github.com/Animmaster/Show-case-effect).
