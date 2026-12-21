# E-Cell CMRCET

Use Node 22.14 or newer with built-in SQLite. Run `npm start` and open http://localhost:3000. Run `npm test` to exercise local registration against a temporary database.

## Registration

The Node server handles POST /api/register. Registrations are unique per event by email and roll number. Submissions are stored in registrations.sqlite outside public/. To review entries, open the file with a SQLite viewer and select the registrations table. The site provides on-screen confirmation only.

On Vercel, the private Blob store holds the SQLite database at `database/ecell.sqlite` and uploaded images under `site-images/`. Keep `BLOB_READ_WRITE_TOKEN` private. Local development uses a separate database and local uploads.

## Content

Sign in at [Member workspace](https://ecellcmrcet.vercel.app/admin.html). Saved changes appear on the public website without a deployment.

- **Council** manages public profiles. Set display positions 1 and 2 for the two large leadership cards. Enter full HTTPS profile links. Removing a portrait restores the initials.
- **Gallery** accepts up to 20 JPG, PNG or WebP photos per batch. They share an initial caption that can be edited individually.
- **Past Events** manages albums on Home and Events. Add up to 20 photos, choose the cover and save. Removing an item unpublishes it. Private storage retains the uploaded files.
- **Events** manages upcoming events and registration questions. Remove an event to close registration and archive its responses.
- **Registrations** includes per-event Excel downloads and a full export with council, gallery and past-event sheets.
- **Blogs** supports drafts, immediate publication and scheduling in Indian Standard Time.
- **Members** lets the administrator invite users and revoke access. Council profiles and sign-in accounts are managed independently.

## Credits

[CMRCET CIE](https://cmrcet.ac.in/page/about-cie) describes the lab facilities and incubation resources. The advisor information and campus photographs come from the [Head of CIE page](https://cmrcet.ac.in/page/head-cie). Check reuse permissions before a public launch. The [E-Cell CMRCET board announcement](https://www.linkedin.com/company/e-cell-cmrcet) and organizer input supplied the council roster.

Figtree is locally hosted under the SIL Open Font License in public/media/license.txt. The shuttle illustration was generated for this site. Scroll interactions were independently implemented with inspiration from [WonJyou](https://github.com/Animmaster/Scroll-Animation-WonJyou) and [Show-case-effect](https://github.com/Animmaster/Show-case-effect).
