import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  LEAD_BUDGETS,
  LEAD_CHANNELS,
  LEAD_PLACEMENTS,
  LEAD_PREFERRED_CHANNELS,
  LEAD_PURPOSES,
  messengerHref,
  parseLeadInput,
} from "@/lib/leads";
import { locales } from "@/lib/i18n";

/** A call-back form lead as the site posts one, before any answers. */
const formLead = (extra: Record<string, unknown> = {}) => ({
  channel: "form",
  placement: "contact_section",
  locale: "en",
  path: "/en/contact",
  name: "Test Visitor",
  phone: "972501234567",
  ...extra,
});

const parsed = (body: unknown) => {
  const result = parseLeadInput(body);
  assert.ok(result.ok, "the lead should be accepted");
  return result.lead;
};

describe("a form visitor's answers", () => {
  it("records a link-hub navigation without pretending it is an enquiry", () => {
    const lead = parsed({
      channel: "navigation", placement: "links", locale: "en",
      path: "/en/links", message: "VIP",
    });
    assert.equal(lead.channel, "navigation");
    assert.equal(lead.placement, "links");
    assert.equal(lead.message, "VIP");
  });
  it("keeps every answer the site offers", () => {
    const lead = parsed(
      formLead({ preferredChannel: "viber", purpose: "investment", budget: "1m_5m" }),
    );
    assert.equal(lead.preferredChannel, "viber");
    assert.equal(lead.purpose, "investment");
    assert.equal(lead.budget, "1m_5m");
  });

  it("accepts each value in each list", () => {
    for (const value of LEAD_PREFERRED_CHANNELS) {
      assert.equal(parsed(formLead({ preferredChannel: value })).preferredChannel, value);
    }
    for (const value of LEAD_PURPOSES) {
      assert.equal(parsed(formLead({ purpose: value })).purpose, value);
    }
    for (const value of LEAD_BUDGETS) {
      assert.equal(parsed(formLead({ budget: value })).budget, value);
    }
  });

  it("drops an answer it does not know, and keeps the lead", () => {
    // The old tour form's band, or anything a stale page might still post.
    const lead = parsed(
      formLead({ preferredChannel: "signal", purpose: "both", budget: "100-200" }),
    );
    assert.equal(lead.name, "Test Visitor");
    assert.ok(!("preferredChannel" in lead));
    assert.ok(!("purpose" in lead));
    assert.ok(!("budget" in lead));
  });

  it("omits an unanswered question rather than storing null", () => {
    // The published rules gate the create with `hasOnly`: a key that is not
    // there cannot be refused, and a document without these keeps the shape
    // every earlier ruleset accepted.
    const lead = parsed(formLead({ preferredChannel: null, purpose: undefined }));
    assert.deepEqual(
      Object.keys(lead).filter((key) =>
        ["preferredChannel", "purpose", "budget"].includes(key),
      ),
      [],
    );
  });

  it("leaves a click-through lead's shape exactly as it was", () => {
    const lead = parsed({
      channel: "whatsapp",
      placement: "fab",
      locale: "az",
      path: "/az",
      message: "Salam",
    });
    assert.deepEqual(Object.keys(lead).sort(), [
      "channel",
      "locale",
      "message",
      "path",
      "placement",
      "project",
      "unit",
    ]);
  });

  it("still requires a name and a number, answers or not", () => {
    const noPhone = parseLeadInput(
      formLead({ phone: "", preferredChannel: "telegram", budget: "over_5m" }),
    );
    assert.equal(noPhone.ok, false);
    const noName = parseLeadInput(formLead({ name: " ", purpose: "residence" }));
    assert.equal(noName.ok, false);
  });

  it("takes a VIP request with only a number, as the ad's landing form sends it", () => {
    // Gubi, 2026-10-20: a Meta ad lands on /vip; the office asks the name on the call.
    const lead = parsed(formLead({ placement: "vip_request", path: "/ka/vip", name: "" }));
    assert.equal(lead.placement, "vip_request"); assert.equal(lead.phone, "972501234567");
    assert.equal(parseLeadInput(formLead({ placement: "vip_request", name: "", phone: "" })).ok, false);
    assert.equal(parseLeadInput(formLead({ placement: "vip_paid", name: "" })).ok, false);
  });
});

describe("messengerHref", () => {
  it("opens Viber and Telegram on the number, with its plus", () => {
    assert.equal(
      messengerHref("viber", "972501234567"),
      "viber://chat?number=%2B972501234567",
    );
    assert.equal(messengerHref("telegram", "972501234567"), "https://t.me/+972501234567");
  });

  it("reads a number typed with its own punctuation", () => {
    assert.equal(messengerHref("telegram", "+995 555 12-34-56"), "https://t.me/+995555123456");
  });

  it("gives no link for something that is not a number", () => {
    assert.equal(messengerHref("viber", "12"), null);
    assert.equal(messengerHref("telegram", ""), null);
  });
});

/*
 * Every closed set in `isValidLead` is a second copy of a list in
 * `lib/leads.ts`, and a value added to one and not the other is refused on
 * write - silently, for the click-through channels. Read the rules file and
 * hold the two to each other.
 */
describe("firestore.rules mirrors lib/leads.ts", () => {
  const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  const start = rules.indexOf("function isValidLead");
  // Comments stripped first: one apostrophe in "the visitor's answers" would
  // otherwise open a quoted value that runs to the next one.
  const body = rules
    .slice(start, rules.indexOf("\n    }", start))
    .replace(/\/\/.*$/gm, "");

  /** The quoted values in `lead.<field> in [ ... ]`, across line breaks. */
  const listIn = (field: string) => {
    const match = body.match(new RegExp(`lead\\.${field} in \\[([^\\]]*)\\]`));
    assert.ok(match, `isValidLead should check lead.${field}`);
    return [...match[1].matchAll(/'([^']*)'/g)].map((value) => value[1]);
  };

  /** The keys `hasOnly` lets through. */
  const allowedKeys = () => {
    const match = body.match(/hasOnly\(\[([\s\S]*?)\]\)/);
    assert.ok(match);
    return [...match[1].matchAll(/'([^']*)'/g)].map((value) => value[1]);
  };

  it("has the same channels, placements and languages", () => {
    assert.deepEqual(listIn("channel"), [...LEAD_CHANNELS]);
    assert.deepEqual(listIn("placement"), [...LEAD_PLACEMENTS]);
    assert.deepEqual(listIn("locale"), [...locales]);
  });

  it("has the same answers a form visitor may give", () => {
    assert.deepEqual(listIn("preferredChannel"), [...LEAD_PREFERRED_CHANNELS]);
    assert.deepEqual(listIn("purpose"), [...LEAD_PURPOSES]);
    assert.deepEqual(listIn("budget"), [...LEAD_BUDGETS]);
  });

  it("lets every key the endpoint can write through hasOnly", () => {
    const keys = allowedKeys();
    const lead = parsed(
      formLead({
        email: "a@example.com",
        consent: true,
        message: "x",
        preferredChannel: "viber",
        purpose: "investment",
        budget: "over_5m",
        tourPackage: { id: "abc123", name: "ბათუმის ტური" },
        broker: { id: "b1", name: "გიორგი" },
      }),
    );
    // The server adds these three to what the endpoint parsed.
    for (const key of [...Object.keys(lead), "status", "createdAt", "context"]) {
      assert.ok(keys.includes(key), `hasOnly should allow '${key}'`);
    }
  });
});
