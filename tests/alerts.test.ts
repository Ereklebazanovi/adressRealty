import { afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SelectionDoc } from "@/lib/selections";

/*
 * The two office alerts, rendered by the real code with `fetch` replaced:
 * nothing is sent, and what would have been sent to Resend is inspected.
 */
process.env.RESEND_API_KEY = "test-not-sent";
process.env.LEAD_ALERT_EMAIL = "one@example.test, two@example.test";

type Alerts = typeof import("@/lib/lead-alert");
let alerts: Alerts;

type Sent = { to: string[]; subject: string; html: string; text: string };
let sent: Sent[] = [];

const realFetch = globalThis.fetch;
before(async () => {
  alerts = await import("@/lib/lead-alert");
});
beforeEach(() => {
  sent = [];
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ id: "test" }), { status: 200 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

function selection(overrides: Partial<SelectionDoc> = {}): SelectionDoc {
  return {
    id: "AbCdEfGhIjKl",
    locale: "az",
    recipientName: "Ramin Aliyev",
    contactId: "c123",
    intro: "",
    items: [
      {
        projectSlug: "next-address-batumi",
        planId: "abcdefgh",
        note: "",
        snapshot: {
          projectName: "Next Address Batumi",
          planName: "2+1",
          areaSqm: 78,
          priceFromUsd: 142_000,
        },
      },
    ],
    createdBy: "broker",
    createdAt: "2026-09-22T09:10:00Z",
    editedAt: null,
    revokedAt: null,
    viewCount: 2,
    firstViewedAt: "2026-09-22T18:40:00Z",
    lastViewedAt: "2026-09-24T21:05:00Z",
    ...overrides,
  } as SelectionDoc;
}

describe("hot-client alert", () => {
  it("names the client and the count in the subject", async () => {
    await alerts.sendHotSelectionAlert(selection(), 3);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, "ცხელი კლიენტი: Ramin Aliyev - შეთავაზება გაიხსნა 3-ჯერ");
  });

  it("goes to every configured recipient", async () => {
    await alerts.sendHotSelectionAlert(selection(), 3);
    assert.deepEqual(sent[0].to, ["one@example.test", "two@example.test"]);
  });

  it("links to the panel filtered to this client, in both versions", async () => {
    await alerts.sendHotSelectionAlert(selection(), 3);
    const link = "https://adressrealty.com/admin/selections?contact=c123";
    assert.ok(sent[0].text.includes(link), "text");
    assert.ok(sent[0].html.includes(`href="${link}"`), "html");
  });

  it("links to the whole list when the selection has no contact", async () => {
    await alerts.sendHotSelectionAlert(selection({ contactId: null }), 3);
    assert.ok(sent[0].text.includes("(https://adressrealty.com/admin/selections)"));
  });

  it("prints times on the office's clock", async () => {
    await alerts.sendHotSelectionAlert(selection(), 3);
    // 18:40 UTC is 22:40 in Tbilisi.
    assert.match(sent[0].text, /პირველად: .*22:40/);
  });

  it("escapes a name typed into the panel", async () => {
    await alerts.sendHotSelectionAlert(selection({ recipientName: "<img src=x>" }), 3);
    assert.ok(!sent[0].html.includes("<img src=x>"));
    assert.ok(sent[0].html.includes("&lt;img src=x&gt;"));
  });

  it("says so when the client has no name", async () => {
    await alerts.sendHotSelectionAlert(selection({ recipientName: "" }), 3);
    assert.match(sent[0].subject, /სახელის გარეშე/);
  });
});

describe("new-lead alert", () => {
  it("keeps a page link's address in the plain-text version", async () => {
    await alerts.sendLeadAlert(
      {
        channel: "form",
        placement: "tour_booking",
        locale: "ka",
        path: "/ka/tour",
        name: "Test",
        phone: "995555000000",
        consent: false,
      },
      { country: null, referer: null, userAgent: null },
      true,
    );
    assert.ok(sent[0].text.includes("/ka/tour (https://adressrealty.com/ka/tour)"));
  });

  const context = { country: "IL", referer: null, userAgent: null };
  const formLead = {
    channel: "form" as const,
    placement: "contact_section" as const,
    locale: "en" as const,
    path: "/en/contact",
    name: "Dana Levi",
    phone: "972501234567",
  };

  it("lists the visitor's answers under the number, in Georgian", async () => {
    await alerts.sendLeadAlert(
      { ...formLead, preferredChannel: "viber", purpose: "investment", budget: "1m_5m" },
      context,
      true,
    );
    const lines = sent[0].text.split("\n");
    const phone = lines.indexOf("ტელეფონი: 972501234567");
    assert.ok(phone >= 0, "the phone row");
    assert.deepEqual(lines.slice(phone + 1, phone + 4), [
      "დაკავშირება: Viber",
      "მიზანი: ინვესტიცია",
      "ბიუჯეტი: $1M-5M",
    ]);
  });

  it("names a messenger in the subject, where a locked phone shows it", async () => {
    await alerts.sendLeadAlert({ ...formLead, preferredChannel: "telegram" }, context, true);
    assert.equal(
      sent[0].subject,
      "ახალი მოთხოვნა საიტიდან: Dana Levi, 972501234567 · Telegram",
    );
  });

  it("adds nothing to the subject for a call, or for no answer", async () => {
    await alerts.sendLeadAlert({ ...formLead, preferredChannel: "call" }, context, true);
    await alerts.sendLeadAlert(formLead, context, true);
    for (const mail of sent) {
      assert.equal(mail.subject, "ახალი მოთხოვნა საიტიდან: Dana Levi, 972501234567");
    }
  });

  it("prints no empty rows for questions left unanswered", async () => {
    await alerts.sendLeadAlert(formLead, context, true);
    assert.ok(!sent[0].text.includes("დაკავშირება"));
    assert.ok(!sent[0].text.includes("მიზანი"));
    assert.ok(!sent[0].text.includes("ბიუჯეტი"));
  });
});
