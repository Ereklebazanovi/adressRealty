"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, Check, Pencil, Plus, Save, Trash2 } from "lucide-react";
import {
  deletePartner,
  newPartnerId,
  savePartner,
  swapPartnerOrder,
  watchPartners,
} from "@/lib/firebase/partners-admin";
import { PARTNER_TYPES, partnerUrlOf, type Partner, type PartnerType } from "@/lib/partners";
import { useAuth } from "./auth-provider";
import { SelectField } from "./controls";
import { Field } from "./field";
import { ImageUpload } from "./image-upload";
import { refreshSite } from "./refresh-site";
import { Badge, Button, Callout, EmptyState, ROW, Table, TableFrame, Td, Th } from "./ui";
import { partnersUi } from "./copy";

/**
 * /admin/partners - the companies that are not developers. One language for
 * the name, because it is a company's name as the company writes it.
 *
 * The site link is checked here as the site will check it (`partnerUrlOf`):
 * anything but an https address is refused on save rather than silently
 * dropped from the page later.
 */

function freshPartner(order: number): Partner {
  return { id: newPartnerId(), name: "", logo: "", url: "", type: "tour", order, active: true };
}

export function PartnersAdmin() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Partner[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partner | null>(null);
  const [status, setStatus] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "ok"; text: string } | { kind: "error"; text: string }
  >({ kind: "idle" });

  useEffect(
    () =>
      watchPartners(
        (next) => {
          setRows(next);
          setError(null);
        },
        (failure) => setError(failure.message),
      ),
    [],
  );

  async function onSave() {
    if (!draft || !user) return;
    const url = draft.url.trim() ? partnerUrlOf(draft.url) : "";
    if (!draft.name.trim() || (draft.url.trim() && !url)) {
      setStatus({ kind: "error", text: partnersUi.invalid });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await savePartner({ ...draft, name: draft.name.trim(), url }, user.uid);
      const refreshed = await refreshSite(user);
      setDraft(null);
      setStatus({ kind: "ok", text: refreshed === "refreshed" ? partnersUi.saved : partnersUi.savedDelayed });
    } catch {
      setStatus({ kind: "error", text: partnersUi.failed });
    }
  }

  async function onMove(index: number, delta: -1 | 1) {
    if (!rows || !user) return;
    const a = rows[index];
    const b = rows[index + delta];
    if (!a || !b) return;
    const ordered = a.order === b.order ? { ...b, order: b.order + delta } : b;
    await swapPartnerOrder(a, ordered, user.uid);
    await refreshSite(user);
  }

  async function onDelete(partner: Partner) {
    if (!user || !confirm(partnersUi.removeConfirm)) return;
    await deletePartner(partner.id);
    await refreshSite(user);
  }

  const nextOrder = (rows ?? []).reduce((max, entry) => Math.max(max, entry.order), 0) + 10;

  return (
    <div className="flex flex-col gap-4">
      {!draft && (
        <div>
          <Button
            variant="primary"
            icon={<Plus className="size-3.5" />}
            onClick={() => {
              setDraft(freshPartner(nextOrder));
              setStatus({ kind: "idle" });
            }}
          >
            {partnersUi.add}
          </Button>
        </div>
      )}

      {status.kind === "ok" && (
        <Callout tone="success" icon={<Check className="size-3.5" />}>
          {status.text}
        </Callout>
      )}
      {status.kind === "error" && !draft && (
        <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
          {status.text}
        </Callout>
      )}

      {draft && (
        <section className="grid gap-4 rounded-lg border border-rule bg-surface p-4 sm:p-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <div>
            <ImageUpload
              label={partnersUi.logo}
              aspect="wide"
              value={draft.logo || undefined}
              onUploaded={(image) => setDraft({ ...draft, logo: image.url })}
              onClear={() => setDraft({ ...draft, logo: "" })}
            />
            <p className="mt-1 text-[0.72rem] text-petrol/70">{partnersUi.logoHint}</p>
          </div>
          <div className="flex flex-col gap-3">
            <Field
              label={partnersUi.fieldName}
              required
              value={draft.name}
              onChange={(value) => setDraft({ ...draft, name: value })}
            />
            <Field
              label={partnersUi.fieldUrl}
              hint={partnersUi.fieldUrlHint}
              type="url"
              value={draft.url}
              onChange={(value) => setDraft({ ...draft, url: value })}
            />
            <SelectField
              label={partnersUi.fieldType}
              value={draft.type}
              choices={PARTNER_TYPES.map((type) => ({ value: type, label: partnersUi.types[type] }))}
              onChange={(value) => setDraft({ ...draft, type: value as PartnerType })}
            />
            <label className="flex items-center gap-2 text-[0.83rem] text-petrol">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(event) => setDraft({ ...draft, active: event.target.checked })}
                className="size-4 accent-brand-600"
              />
              {partnersUi.fieldActive}
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={<Save className="size-3.5" />}
                busy={status.kind === "busy"}
                onClick={() => void onSave()}
              >
                {partnersUi.save}
              </Button>
              <Button onClick={() => setDraft(null)}>{partnersUi.cancel}</Button>
            </div>
            {status.kind === "error" && (
              <div role="alert">
                <Callout tone="danger" icon={<AlertTriangle className="size-3.5" />}>
                  {status.text}
                </Callout>
              </div>
            )}
          </div>
        </section>
      )}

      {error ? (
        <EmptyState text={error} />
      ) : rows === null ? null : rows.length === 0 ? (
        <EmptyState text={partnersUi.empty} />
      ) : (
        <TableFrame>
          <Table minWidth="32rem">
            <thead>
              <tr>
                <Th>{partnersUi.fieldName}</Th>
                <Th className="w-36">{partnersUi.fieldType}</Th>
                <Th className="w-56 text-right">{""}</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((partner, index) => (
                <tr key={partner.id} className={ROW}>
                  <Td>
                    <p className="font-medium text-petrol">{partner.name}</p>
                    {partner.url && <p className="text-[0.72rem] break-all text-petrol/70">{partner.url}</p>}
                    <div className="mt-1">
                      <Badge tone={partner.active ? "positive" : "neutral"}>
                        {partner.active ? partnersUi.active : partnersUi.hidden}
                      </Badge>
                    </div>
                  </Td>
                  <Td className="text-[0.78rem] text-petrol/80">{partnersUi.types[partner.type]}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" icon={<ArrowUp className="size-3.5" />} title={partnersUi.moveUp} disabled={index === 0} onClick={() => void onMove(index, -1)} />
                      <Button size="sm" variant="ghost" icon={<ArrowDown className="size-3.5" />} title={partnersUi.moveDown} disabled={index === rows.length - 1} onClick={() => void onMove(index, 1)} />
                      <Button
                        size="sm"
                        icon={<Pencil className="size-3.5" />}
                        onClick={() => {
                          setDraft({ ...partner });
                          setStatus({ kind: "idle" });
                        }}
                      >
                        {partnersUi.edit}
                      </Button>
                      <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} title={partnersUi.remove} onClick={() => void onDelete(partner)} />
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableFrame>
      )}
    </div>
  );
}
