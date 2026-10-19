import test from "node:test";
import assert from "node:assert/strict";
import { v2 as cloudinary } from "cloudinary";
import { createProjectDraft, setDraftVisibility, withPictureCopies } from "../lib/project-draft";

/** A public/VIP switch copies pictures instead of asking for a re-upload of
 * every photo (the user, 2026-10-19). No network: the SDK upload is replaced. */
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "adress"; process.env.CLOUDINARY_API_KEY = "key"; process.env.CLOUDINARY_API_SECRET = "secret";
const { photosWithAccess, storedImage } = await import("../lib/photo-access");
const open = (id: string) => `https://res.cloudinary.com/adress/image/upload/v11/address-realty/projects/${id}.jpg`;
const closed = (id: string, v = 22) => `https://res.cloudinary.com/adress/image/authenticated/v${v}/address-realty/projects/${id}.jpg`;
function mockUpload() {
  const calls: { from: string; options: Record<string, unknown> }[] = [];
  const original = cloudinary.uploader.upload;
  cloudinary.uploader.upload = (async (from: string, options: Record<string, unknown>) => {
    calls.push({ from, options });
    return { public_id: options.public_id, type: options.type, version: 22, format: "jpg" };
  }) as unknown as typeof cloudinary.uploader.upload;
  return { calls, restore: () => { cloudinary.uploader.upload = original; } };
}

test("only this account's stored originals are copied, never another host or a transformation", () => {
  assert.deepEqual(storedImage(open("a"), "adress"), { type: "upload", version: 11, publicId: "address-realty/projects/a", format: "jpg" });
  for (const bad of ["https://res.cloudinary.com/other/image/upload/v1/a.jpg", "https://evil.test/adress/image/upload/v1/a.jpg", "https://res.cloudinary.com/adress/image/upload/w_200/v1/a.jpg?x=1", "https://res.cloudinary.com/adress/image/upload/w_200,h_100/v1/a.jpg", "https://res.cloudinary.com/adress/image/fetch/v1/a.jpg"]) assert.equal(storedImage(bad, "adress"), null);
});

test("switching to VIP copies each open picture once under its own id, as an authenticated asset, and keeps the original", async () => {
  const m = mockUpload();
  try {
    const photos = await photosWithAccess([open("a"), open("a"), open("b"), closed("c")], "vip");
    assert.deepEqual(photos, { [open("a")]: closed("a"), [open("b")]: closed("b") });
    assert.equal(m.calls.length, 2);
    assert.deepEqual(m.calls[0].from, open("a"));
    assert.deepEqual({ public_id: m.calls[0].options.public_id, type: m.calls[0].options.type, overwrite: m.calls[0].options.overwrite }, { public_id: "address-realty/projects/a", type: "authenticated", overwrite: false });
    await assert.rejects(photosWithAccess(["https://images.example/a.jpg"], "vip"), /ამ ანგარიშზე ატვირთული არ არის/);
    await assert.rejects(photosWithAccess([open("a")], "secret"));
  } finally { m.restore(); }
});

test("switching back to public reads the protected picture through a server-signed URL only", async () => {
  const m = mockUpload();
  try {
    const photos = await photosWithAccess([closed("c")], "public");
    assert.equal(photos[closed("c")], "https://res.cloudinary.com/adress/image/upload/v22/address-realty/projects/c.jpg");
    assert.match(m.calls[0].from, /\/image\/authenticated\/s--[^/]+--\/v22\/address-realty\/projects\/c\.jpg$/);
    assert.equal(m.calls[0].options.type, "upload");
  } finally { m.restore(); }
});

test("a proposal's pictures and drawing confirmations follow their copies, and then the VIP switch passes", () => {
  const draft = createProjectDraft({ id: "vip", ownerUid: "broker", slug: "next-oriental", now: "2026-10-19T10:00:00Z" });
  draft.project.image = open("a"); draft.project.gallery = [{ src: open("b"), kind: "exterior" }];
  draft.project.layoutImages = [{ image: open("d"), areaSqm: null, block: "", number: "501" }];
  draft.drawingConfirmations = [{ image: open("d"), block: "", proposedNumbers: "501", printedLabel: "501", confirmed: true }];
  assert.equal(setDraftVisibility(draft, "vip").result.ok, false);
  const copied = withPictureCopies(draft, { [open("a")]: closed("a"), [open("b")]: closed("b"), [open("d")]: closed("d"), [open("x")]: "https://evil.test/x.jpg" });
  assert.deepEqual([copied.project.image, copied.project.gallery[0].src, copied.project.layoutImages[0].image, copied.drawingConfirmations[0].image], [closed("a"), closed("b"), closed("d"), closed("d")]);
  assert.equal(setDraftVisibility(copied, "vip").result.ok, true);
});
