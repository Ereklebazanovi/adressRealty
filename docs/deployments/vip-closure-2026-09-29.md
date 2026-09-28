# VIP closure, 2026-09-29

Until this change a VIP project was off every list but readable by anyone
holding the web key, which ships in every page: the `projects` rule was
`allow read: if true`, the availability board of any slug was readable, and
the photographs were ordinary public Cloudinary uploads. After it, a VIP
project, its board and its photographs reach only a broker, or a visitor
holding a live personal link, checked on the server per request.

The pieces, and why each one exists, are in `AGENTS.md` (content model,
"A project is `public` or `vip`"). This file is the order they go live in.

## Why the order matters

Each step is safe on its own only if the ones before it are done.

- The code's anonymous read asks Firestore for `visibility == "public"`. A
  project with no `visibility` field does not match. On 2026-09-29 four of
  the six live projects had none (`batumi-marine-residence`,
  `krtsanisi-luxury-residence`, `next-address-batumi`,
  `saburtalo-park-avenue`), so pushing the code first would have left the
  public catalogue with one project.
- The code reads VIP through the service account. Pushing before the Vercel
  variable exists is safe (VIP pages 404, the public site is unchanged) but
  every VIP link is dead until it does.
- The tightened rules refuse the *old* code's list read outright, because
  that read did not filter. Publishing the rules before the new code is live
  would drop the whole live catalogue to the repo's demo fallback.

## Steps

1. **Backfill `visibility`.** Every project document gets
   `visibility: "public"` unless it is VIP. Dry run first: list the documents
   missing the field; then write, with a JSON backup of each document taken
   before the write. By hand: Firebase console -> Firestore -> `projects` ->
   each document -> Add field -> `visibility`, string, `public`.
   Check: an anonymous `runQuery` for `visibility == "public"` returns every
   public project.
2. **Service account.** Google Cloud console, project `adressrealty-72be6`
   -> IAM & Admin -> Service accounts -> Create: `adress-vip-reader`, role
   **Cloud Datastore Viewer** only. Keys -> Add key -> JSON. In Vercel ->
   Settings -> Environment Variables: `FIREBASE_SERVICE_ACCOUNT_JSON`, the
   whole file on one line, **Sensitive**, Production and Preview. Delete the
   downloaded file afterwards. The value is never sent in a chat, committed,
   or printed.
3. **Push the code** and wait for the deploy.
4. **Verify live**, on a phone and a laptop:
   - `/en/projects` lists every public project, and not the VIP one.
   - `/en/projects/lisi-lake-villas` (VIP) is a 404.
   - A selection link opens; its public apartments show as before; its VIP
     apartment opens at `/s/{id}/projects/{slug}` with photographs.
   - A VIP member link opens its collection and each project in it.
   - `/en/vip` shows the teasers with their blurred covers.
   - A photograph URL on a VIP page is `/api/vip-media/...`, never
     `res.cloudinary.com`.
   - The panel: projects list, offers (public projects only), selections,
     brokers all load after sign-in.
5. **Publish the rules**:
   `firebase deploy --only firestore:rules --account <owner account>`.
6. **Verify again**: everything in step 4, plus an anonymous REST `GET` of
   `projects/lisi-lake-villas` and of `availability/lisi-lake-villas` answers
   403, and the same for a public project answers 200.

## Rollback

Undo in reverse order, and only as far back as the fault.

- **Rules at fault** (step 5): republish the previous ruleset from Firebase
  console -> Firestore -> Rules -> history, or check out the previous
  `firestore.rules` and deploy it. The code does not depend on the tightened
  rules, so this alone restores the old exposure and nothing else.
- **Code at fault** (step 3): Vercel -> Deployments -> the previous
  production deployment -> Promote. Roll the rules back first if step 5 is
  done: the old code's unfiltered list is refused by the new rules.
- **Service account** (step 2): removing the variable is safe at any time;
  VIP pages 404 and the public site is unaffected. Delete the key in Google
  Cloud if it may have leaked.
- **Backfill** (step 1): never needs undoing. The field is what the panel
  writes on every save anyway, and the old code ignores it.

## Known limits

Still readable without a link, by design or for now:

- A selection document, by its id: it holds a snapshot of project and plan
  names. The id is the key.
- `brokers/*`: a broker attached to a VIP project lists its slug, and the
  site's layout sends the broker list to every page.
- The demo VIP project's photographs are Unsplash URLs, public by nature.
  The editor will not save a VIP project until every photograph is
  re-uploaded as protected.

## Record, 2026-09-29

What was actually done, in order. All checks are anonymous REST reads with
the public web key, or plain page fetches of https://adressrealty.com.

1. **Backfill.** Full backup of the six project documents taken first. Then
   `visibility: "public"` written, and only that field, on the four without
   it, each with an `updateTime` precondition so nothing changed since the
   backup could be overwritten. After: the public query returned five
   documents, the VIP one not among them.
2. **Service account** `adress-vip-reader@adressrealty-72be6.iam.gserviceaccount.com`,
   Cloud Datastore Viewer. The first value pasted into Vercel did not work
   (the build logged `privileged read unavailable` twice, including after a
   redeploy); the same key worked with the repo's reader locally and in a
   local `next build`. It was re-added through the Vercel CLI from the JSON
   file (Sensitive, Production and Preview), after which the build logged
   no failure. A Vercel variable only reaches deployments built after it is
   saved: redeploy after any change to it.
3. **Code** was already on `main` (8b50728..58c80ff) and live. Verified: five
   public projects in every language; `/en/projects/lisi-lake-villas` 404;
   `/en/vip` shows one teaser (location and district only) with a 48x36
   cover; `/api/vip-media` and the personal-link routes 404 for a bad link;
   no VIP slug in the sitemap or the page HTML.
4. **Rules** published with `firebase deploy --only firestore:rules`.
   After: a VIP project, an unfiltered list and a VIP board answer 403; a
   public project 200; the public query still five.

   The first publication let a board whose project does not exist through
   (404, not 403). Deleting a project leaves its board behind, so a deleted
   VIP project's apartments would have stayed readable by slug. The rule now
   checks `exists()` first; republished, and the orphan answers 403.
