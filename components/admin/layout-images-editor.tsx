"use client";

import { Trash2 } from "lucide-react";
import type { LayoutImage } from "@/lib/data";
import { areaFromFileName } from "@/lib/layout-images";
import { thumbnailUrl } from "@/lib/cloudinary";
import { ImageUpload } from "./image-upload";
import { IconButton } from "./ui";
import { ui } from "./copy";

/**
 * Drawings per apartment, the way developers deliver them: a folder of files
 * named by area ("42 კვ.მ.png") or by apartment number ("202.JPG"). The area
 * is read from the file name on upload, so a folder of forty drawings is one
 * drop and a glance down the list, not forty forms. Everything stays editable:
 * a name like "202" is an apartment number, and the broker moves it across.
 *
 * The board picks from this list per apartment (lib/layout-images.ts); the
 * plan types above keep their own picture for the apartments no drawing fits.
 */
export function LayoutImagesEditor({
  rows,
  vip,
  onChange,
  onAppend,
  disabled,
}: {
  rows: LayoutImage[];
  vip: boolean;
  onChange: (rows: LayoutImage[]) => void;
  onAppend: (row: LayoutImage) => void;
  disabled: boolean;
}) {
  const patch = (index: number, value: Partial<LayoutImage>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...value } : row)));

  return (
    <div className="mt-5 grid gap-3 border-t border-rule pt-4">
      <div>
        <p className="text-[0.82rem] font-medium text-petrol">{ui.layoutImagesTitle}</p>
        <p className="mt-1 text-[0.75rem] leading-relaxed text-petrol/75">{ui.layoutImagesHint}</p>
      </div>
      <ImageUpload
        label={ui.layoutImagesUpload}
        multiple
        vip={vip}
        disabled={disabled}
        onUploaded={(image) =>
          onAppend({ image: image.url, areaSqm: areaFromFileName(image.fileName ?? ""), block: "", number: "" })
        }
      />
      {rows.length > 0 && (
        <ul className="grid gap-2">
          {rows.map((row, index) => (
            <li key={`${row.image}-${index}`} className="flex flex-wrap items-end gap-2 rounded-md border border-rule p-2">
              {/* A plain <img>: a 64px thumbnail Cloudinary already sizes. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={row.image.includes("/image/authenticated/") ? "data:," : thumbnailUrl(row.image, 128)}
                alt=""
                className="size-16 shrink-0 rounded border border-rule bg-white object-contain"
              />
              <label className="w-24 text-[0.72rem] text-petrol/80">
                {ui.layoutImagesArea}
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  min={1}
                  value={row.areaSqm ?? ""}
                  disabled={disabled || Boolean(row.number.trim())}
                  onChange={(event) => patch(index, { areaSqm: event.target.value ? Number(event.target.value) : null })}
                  className="mt-1 h-9 w-full rounded-md border border-rule bg-surface px-2 text-[0.82rem] text-petrol"
                />
              </label>
              <label className="w-24 text-[0.72rem] text-petrol/80">
                {ui.layoutImagesBlock}
                <input
                  value={row.block}
                  maxLength={20}
                  placeholder="D-A"
                  disabled={disabled}
                  onChange={(event) => patch(index, { block: event.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-rule bg-surface px-2 text-[0.82rem] text-petrol"
                />
              </label>
              <label className="min-w-40 flex-1 text-[0.72rem] text-petrol/80">
                {ui.layoutImagesNumbers}
                <input
                  value={row.number}
                  maxLength={200}
                  placeholder="202, 302"
                  disabled={disabled}
                  onChange={(event) => patch(index, { number: event.target.value })}
                  className="mt-1 h-9 w-full rounded-md border border-rule bg-surface px-2 text-[0.82rem] text-petrol"
                />
              </label>
              <IconButton
                label={ui.remove}
                icon={<Trash2 className="size-3.5" />}
                variant="danger"
                disabled={disabled}
                onClick={() => onChange(rows.filter((_, i) => i !== index))}
              />
              {row.areaSqm === null && !row.number.trim() && (
                <p className="w-full text-[0.72rem] text-danger">{ui.layoutImagesMissing}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
