# Project motion: the developer's films on the site, without YouTube

Written 2026-10-02 by Claude for Codex. Read `AGENTS.md` in full first, and
the Next.js guide in `node_modules/next/dist/docs/` for anything you touch
in `app/` (this is Next 16; your training data is older).

## Why

Gubi (founder) on 2026-09-29: "when you put the mouse on a project it should
be in motion... 3D videos matter, photographs are not effective." The site
today has no project video at all. There is a YouTube field
(`ProjectDoc.videoId`, `components/project/project-video.tsx`,
`components/admin/video-field.tsx`, `lib/youtube.ts`); it is empty on every
project, and the user does not want YouTube anywhere ("old-fashioned").

## The material (already checked)

Public Google Drive folder `1JO_IHbAstFqJZ2AHHRR8oS7cXD6GHHu6`, subfolder
`Video` (list it with `https://drive.google.com/embeddedfolderview?id=...`,
download with `https://drive.usercontent.google.com/download?id=<id>&export=download&confirm=t`):

| File | Drive id | Length | Source |
|---|---|---|---|
| Gino Holding - Tbilisi Boulevard.mp4 | `1K1xjui9zN8dPtbNAFEADnZBw4QGMtXr_` | 161 s | 3840x2160, 24 fps, H.264 61 Mb/s, AAC, 1.17 GB |
| 1 დღე თბილისის ბულვარში.mp4 | `1IruT2yxOiCn4CX-v-5Kso8qPJGIGWpE7` | 60 s | 1920x1080, 24 fps, H.264 17 Mb/s, AAC, 124 MB |

The first is the 3D architectural film (masterplan with labels, aerials over
the lake, buildings at dusk, interiors). The second is a lifestyle film
(people in the lobby, kindergarten, gardens, a concert). Pick the loop's
shots from the first: aerials and exteriors, no on-screen labels, no hard
cuts inside the loop. `ffmpeg` 9 is installed on this machine.

## What to build

1. **A loop per project.** 6-10 seconds, muted, seamless or at least
   cut-free, from the 3D film. Shown:
   - on the project card (`components/site/project-card.tsx`, home and
     `/projects`): on a device with a fine pointer, the photo cross-fades to
     the loop on hover and back on leave; on touch, the loop plays while
     the card is mostly in view, one card at a time;
   - at the top of the project page (`components/project/project-detail.tsx`,
     the `Parallax` image under the title), the way the home hero plays
     `public/heroVideo.mp4` (read `components/site/hero.tsx`: poster first,
     muted, playsInline, loop).
   The photograph stays the poster and the fallback. Never a blank or black
   box while the video loads: fade the video in on `playing`.
2. **The films, on the project page, in our own player.** A section after
   the gallery (where the YouTube section is now) showing both films as
   posters with a play button and the film's name in five languages. The
   file loads only on tap (`preload="none"`), native `<video controls>`,
   sound on after the tap. A phone gets a 720p file, a larger screen 1080p.
3. **Remove YouTube completely**: the field, the section, `lib/youtube.ts`,
   its tests and dictionary strings. Stored `videoId` values are ignored on
   read (they are all empty); say in `AGENTS.md` that the field is retired.
4. **Data.** One new optional `ProjectDoc` field, parsed field by field in
   `parseProjectDoc` like the rest (see "Reading data defensively" in
   `AGENTS.md`), carried through `toProject` / `docFromProject` /
   `blankProjectDoc`, with tests in the style of `tests/parking.test.ts`.
   Suggested shape, change it if you have a better one:
   `motion: { loop: { src, srcSmall, poster } | null; films: { src, srcSmall, poster, title: Localized, durationSec }[] } | null`.
   Only `https://` URLs on the Blob host are accepted.
5. **The panel** shows the project's loop and films (preview, names editable
   in five languages, remove). Uploading new video from the panel is not
   part of this task (the office cannot cut or compress video; that is a
   later phase), but leave the shape ready for it.

## Hosting and limits (decided)

- **Vercel Blob**, not Cloudinary and not `public/`. Cloudinary is on the
  free plan: 25 credits a month, video uploads capped at 100 MB, and every
  GB delivered spends a credit. The repo should not carry 60 MB binaries.
  The user's Vercel Pro includes 1 TB/month of data transfer (then $0.15/GB);
  Blob storage is $0.023/GB-month and its transfer counts in that 1 TB.
- The user creates the Blob store (Vercel -> Storage -> Create -> Blob ->
  connect to `adressrealty`, all environments), which adds
  `BLOB_READ_WRITE_TOKEN`. Pull it with `vercel env pull` into a scratch
  file, never commit it, never print it. Upload with `@vercel/blob` `put`
  (multipart) from a local script, not through a Route Handler (4.5 MB
  body limit).
- Budgets per file (H.264 High, `+faststart`, yuv420p, so every browser and
  every iPhone plays it):

  | File | Size | Target |
  |---|---|---|
  | loop | 1600 px wide, no audio | <= 4 MB |
  | loop small | 960 px wide, no audio | <= 1.5 MB |
  | poster (per loop and per film) | JPEG, 1600 px | <= 250 KB |
  | film | 1920x1080, AAC 128k | <= 90 MB for 161 s |
  | film small | 1280x720, AAC 96k | <= 40 MB |

  Keep the masters and intermediates outside the repo (scratchpad).
- Bandwidth rules: nothing video-sized is fetched on page load. The loop is
  fetched on hover or on scroll-into-view; the films only on tap. Under
  `prefers-reduced-motion` (use `lib/use-reduced-motion.ts`, never
  `motion/react`'s hook - `AGENTS.md` says why) or `navigator.connection.saveData`,
  no loop plays and the photograph stays.
- **VIP projects get no motion.** Blob URLs are public, and a VIP project's
  media must stay behind `/api/vip-media` (see `AGENTS.md`). The parser or
  the editor must refuse motion on a VIP project, and VIP pages must not
  render it. Add a test.

## Live data

Writing `projects/tbilisi-boulevard` needs the user's explicit go. When you
have it: back up the document to
`C:/Users/admin/Documents/adress-realty-backups/` first, write only the new
field with an `updateTime` precondition, using the Firebase CLI's owner login
the way earlier one-off scripts did (pattern: firebase-tools `auth.js` +
`scopes.js`, REST PATCH with `updateMask`; never print the token). The site
caches project reads for an hour; a production redeploy refreshes it.

## Done means

- `npm run build`, `npm run lint`, `npm test` clean.
- Checked on the live site at 390 px and 1440 px, in a real Chrome
  (headless with CDP is fine): the cards on `/en/projects` play on hover and
  on scroll, the project page opens on the loop, both films play with
  sound, and the Network panel shows no video bytes before the interaction.
  Report the measured file sizes and the project page's first-load bytes.
- Copy rules hold in all five languages (no em dashes, "apartment", brand
  "Adress Realty").
- `AGENTS.md` updated (motion field, Blob as the video host and why, YouTube
  retired, VIP has no motion). Commit and push; say what you could not
  verify.
