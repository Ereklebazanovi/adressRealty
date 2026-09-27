"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import {
  DEFAULT_WHY_GEORGIA_PAGE,
  WHY_GEORGIA_PLACES,
  parseWhyGeorgiaPage,
  type WhyGeorgiaContent,
} from "@/lib/pages";
import { PageEditor, type EditorEntry } from "./page-editor";
import { Chip, Segmented } from "./ui";
import { pagesUi } from "./copy";

/**
 * /admin/pages - one tab per page the office writes. Each tab is a layout
 * handed to `PageEditor`; the page's shape itself lives in `lib/pages.ts`.
 */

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

const TABS = [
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
