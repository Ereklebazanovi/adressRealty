"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  DEFAULT_ABOUT_PAGE,
  DEFAULT_HOME_PAGE,
  DEFAULT_WHY_GEORGIA_PAGE,
  MAX_HOME_STATS,
  WHY_GEORGIA_PLACES,
  parseAboutPage,
  parseHomePage,
  parseWhyGeorgiaPage,
  type AboutPageContent,
  type HomePageContent,
  type WhyGeorgiaContent,
} from "@/lib/pages";
import { PageEditor, type EditorEntry } from "./page-editor";
import { Chip, Segmented } from "./ui";
import { pagesUi } from "./copy";

/**
 * /admin/pages - one tab per page the office writes. Each tab is a layout
 * handed to `PageEditor`; the page's shape itself lives in `lib/pages.ts`.
 */

/**
 * Top to bottom as the home page reads. The sections shared with other pages
 * say so in their hint: a broker correcting the FAQ here should not be
 * surprised to find /tour changed too.
 */
const HOME_LAYOUT: EditorEntry<HomePageContent>[] = [
  { kind: "heading", label: pagesUi.hero, hint: pagesUi.heroHint },
  { kind: "text", key: "heroEyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "heroTitle", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "heroSubtitle", label: pagesUi.heroSubtitle, rows: 3 },
  { kind: "image", key: "heroImage", label: pagesUi.heroImage, hint: pagesUi.heroImageHint },
  {
    kind: "list",
    key: "stats",
    label: pagesUi.stats,
    hint: pagesUi.statsHint,
    optional: true,
    max: MAX_HOME_STATS,
    itemTitle: pagesUi.statValue,
    itemBody: pagesUi.statLabel,
  },
  { kind: "heading", label: pagesUi.showcase, hint: pagesUi.showcaseHint },
  { kind: "text", key: "showcaseEyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "showcaseTitle", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "showcaseLead", label: pagesUi.fieldLead, rows: 3 },
  { kind: "heading", label: pagesUi.why, hint: pagesUi.whyHint },
  { kind: "text", key: "whyEyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "whyTitle", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "whyLead", label: pagesUi.fieldLead, rows: 3 },
  { kind: "list", key: "advantages", label: pagesUi.advantages },
  { kind: "heading", label: pagesUi.faq, hint: pagesUi.faqHint },
  { kind: "text", key: "faqEyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "faqTitle", label: pagesUi.fieldTitle, rows: 2 },
  {
    kind: "list",
    key: "faq",
    label: pagesUi.faqList,
    itemTitle: pagesUi.faqQuestion,
    itemBody: pagesUi.faqAnswer,
  },
  { kind: "heading", label: pagesUi.contact, hint: pagesUi.contactHint },
  { kind: "text", key: "contactEyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "contactTitle", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "contactLead", label: pagesUi.fieldLead, rows: 3 },
];

const WHY_GEORGIA_LAYOUT: EditorEntry<WhyGeorgiaContent>[] = [
  { kind: "heading", label: pagesUi.top },
  { kind: "text", key: "eyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "title", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "lead", label: pagesUi.fieldLead, rows: 4 },
  {
    kind: "list",
    key: "facts",
    label: pagesUi.facts,
    hint: pagesUi.factsHint,
    optional: true,
    itemTitle: pagesUi.factValue,
    itemBody: pagesUi.factLabel,
  },
  ...WHY_GEORGIA_PLACES.flatMap((place): EditorEntry<WhyGeorgiaContent>[] => [
    { kind: "heading", label: pagesUi.places[place] },
    { kind: "image", key: `${place}Image`, label: pagesUi.placeImage, hint: pagesUi.placeImageHint },
    { kind: "text", key: `${place}Title`, label: pagesUi.placeTitle, rows: 2 },
    { kind: "text", key: `${place}Body`, label: pagesUi.placeBody, rows: 5 },
    { kind: "list", key: `${place}Points`, label: pagesUi.placePoints },
  ]),
];

const ABOUT_LAYOUT: EditorEntry<AboutPageContent>[] = [
  { kind: "heading", label: pagesUi.top },
  { kind: "text", key: "eyebrow", label: pagesUi.eyebrow, rows: 1 },
  { kind: "text", key: "title", label: pagesUi.fieldTitle, rows: 2 },
  { kind: "text", key: "lead", label: pagesUi.fieldLead, rows: 4 },
  { kind: "heading", label: pagesUi.who },
  { kind: "text", key: "whoTitle", label: pagesUi.whoTitle, rows: 1 },
  { kind: "text", key: "whoBody", label: pagesUi.whoBody, rows: 5 },
  { kind: "image", key: "image", label: pagesUi.whoImage, hint: pagesUi.whoImageHint },
  { kind: "heading", label: pagesUi.principles },
  { kind: "text", key: "principlesTitle", label: pagesUi.principlesTitle, rows: 1 },
  { kind: "list", key: "principles", label: pagesUi.principlesList },
  { kind: "heading", label: pagesUi.steps },
  { kind: "text", key: "stepsTitle", label: pagesUi.stepsTitle, rows: 1 },
  { kind: "list", key: "steps", label: pagesUi.stepsList },
];

const TABS = [
  {
    id: "home",
    label: pagesUi.tabHome,
    href: "/ka",
    editor: (
      <PageEditor id="home" parse={parseHomePage} defaults={DEFAULT_HOME_PAGE} layout={HOME_LAYOUT} />
    ),
  },
  {
    id: "why-georgia",
    label: pagesUi.tabWhyGeorgia,
    href: "/ka/why-georgia",
    editor: (
      <PageEditor
        id="why-georgia"
        parse={parseWhyGeorgiaPage}
        defaults={DEFAULT_WHY_GEORGIA_PAGE}
        layout={WHY_GEORGIA_LAYOUT}
      />
    ),
  },
  {
    id: "about",
    label: pagesUi.tabAbout,
    href: "/ka/about",
    editor: (
      <PageEditor id="about" parse={parseAboutPage} defaults={DEFAULT_ABOUT_PAGE} layout={ABOUT_LAYOUT} />
    ),
  },
] as const;

export function PagesAdmin() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(TABS[0].id);
  const current = TABS.find((entry) => entry.id === tab) ?? TABS[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label={pagesUi.title}>
          {TABS.map((entry) => (
            <Chip key={entry.id} active={tab === entry.id} onClick={() => setTab(entry.id)} label={entry.label} />
          ))}
        </Segmented>
        <a
          href={current.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[0.76rem] text-petrol/80 hover:text-petrol hover:underline"
        >
          <ExternalLink className="size-3.5" />
          {pagesUi.openPublic}
        </a>
      </div>
      {/* Keyed, so switching tabs mounts a fresh form rather than one page's
          draft under another page's layout. */}
      <div key={current.id}>{current.editor}</div>
    </div>
  );
}
