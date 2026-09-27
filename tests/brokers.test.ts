import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { brokersFor, parseBroker, visibleBrokers } from "@/lib/brokers";
import { parseLeadInput } from "@/lib/leads";

const PHOTO = "https://res.cloudinary.com/demo/image/upload/v1/brokers/a.jpg";

const stored = (extra: Record<string, unknown> = {}) => ({
  name: { ka: "გიორგი", en: "Giorgi" },
  role: { ka: "უფროსი ბროკერი" },
  photo: PHOTO,
  languages: ["ka", "en", "he", "xx", 7],
  allProjects: false,
  projects: ["next-address-batumi", "", 5, "next-address-batumi"],
  order: 10,
  active: true,
  ...extra,
});

describe("parseBroker", () => {
  it("reads a broker and keeps only known languages and real slugs, once each", () => {
    const broker = parseBroker("b1", stored());
    assert.equal(broker?.name.en, "Giorgi");
    assert.deepEqual(broker?.languages, ["ka", "en", "he"]);
    assert.deepEqual(broker?.projects, ["next-address-batumi"]);
  });

  it("refuses a broker with no Georgian name or a bad id", () => {
    assert.equal(parseBroker("b1", stored({ name: { en: "Giorgi" } })), null);
    assert.equal(parseBroker("bad id", stored()), null);
  });

  it("keeps a photograph only from the upload host", () => {
    assert.equal(parseBroker("b1", stored({ photo: "https://evil.example/a.jpg" }))?.photo, "");
    assert.equal(parseBroker("b1", stored({ photo: "http://res.cloudinary.com/x/image/upload/a.jpg" }))?.photo, "");
    assert.equal(parseBroker("b1", stored())?.photo, PHOTO);
  });
});

describe("which brokers a project shows", () => {
  const specialist = parseBroker("s", stored({ order: 30 }))!;
  const generalist = parseBroker("g", stored({ order: 10, allProjects: true, projects: [] }))!;
  const other = parseBroker("o", stored({ order: 20, projects: ["vake-signature"] }))!;
  const hidden = parseBroker("h", stored({ order: 5, allProjects: true, active: false }))!;

  it("puts those attached by name before those who cover every project", () => {
    const ids = brokersFor("next-address-batumi", [generalist, other, hidden, specialist]).map((b) => b.id);
    assert.deepEqual(ids, ["s", "g"]);
  });

  it("lists only active brokers, in the panel's order", () => {
    assert.deepEqual(visibleBrokers([specialist, hidden, generalist]).map((b) => b.id), ["g", "s"]);
  });
});

describe("the broker a visitor asked for, on the lead", () => {
  const ask = (broker: unknown) =>
    parseLeadInput({
      channel: "form",
      placement: "contact_section",
      locale: "en",
      path: "/en/contact",
      name: "Dana",
      phone: "972501234567",
      broker,
    });

  it("is kept with its id and name", () => {
    const result = ask({ id: "b1", name: "გიორგი" });
    assert.ok(result.ok);
    assert.deepEqual(result.lead.broker, { id: "b1", name: "გიორგი" });
  });

  it("is dropped, never a reason to refuse, when it does not parse", () => {
    for (const bad of [{ id: "b 1", name: "x" }, { name: "x" }, "b1", null]) {
      const result = ask(bad);
      assert.ok(result.ok);
      assert.ok(!("broker" in result.lead));
    }
  });
});

describe("firestore.rules and the broker documents", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const start = rules.indexOf("match /brokers/");
  const block = rules.slice(start, rules.indexOf("allow delete", start));
  const keys = [...block.slice(block.indexOf("hasOnly([")).matchAll(/'([^']*)'/g)].map((m) => m[1]);

  it("allows exactly the fields the panel writes", () => {
    // `saveBroker` in lib/firebase/brokers-admin.ts.
    assert.deepEqual(keys.slice(0, 10).sort(), [
      "active",
      "allProjects",
      "languages",
      "name",
      "order",
      "photo",
      "projects",
      "role",
      "updatedAt",
      "updatedBy",
    ]);
  });
});
