"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, ImagePlus, Upload } from "lucide-react";
import {
  ACCEPT_ATTRIBUTE,
  describeUploadProblem,
  imageHostLabel,
  isCloudinaryConfigured,
  thumbnailUrl,
  uploadEndpoint,
  type UploadTicket,
  type UploadedImage,
} from "@/lib/cloudinary";
import { needsShrink, shrinkForUpload } from "@/lib/image-shrink";
import { cn } from "@/lib/utils";
import { Button } from "./ui";
import { FieldLabel } from "./field";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * Uploading a photograph from the machine the broker is sitting at.
 *
 * The file goes browser -> Cloudinary directly. This app's server only signs
 * the request, so a 9MB master never passes through a serverless function
 * with a body limit and a timeout, and progress is real rather than a
 * spinner over a single opaque POST.
 *
 * `XMLHttpRequest` rather than `fetch`, for that last reason only: `fetch`
 * still has no upload progress event. Everything else here is modern.
 */

type UploadState =
  | { phase: "idle" }
  | { phase: "busy"; percent: number; shrinking?: boolean }
  | { phase: "error"; message: string };

/** Ask the server for a ticket. One per file — the timestamp is part of it. */
async function requestTicket(idToken: string, vip: boolean): Promise<UploadTicket> {
  const response = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { authorization: `Bearer ${idToken}`, "content-type": "application/json" },
    body: JSON.stringify({ vip }),
  });

  const body = (await response.json().catch(() => null)) as
    | { ok?: boolean; ticket?: UploadTicket; error?: string }
    | null;

  if (!response.ok || !body?.ok || !body.ticket) {
    throw new Error(body?.error ?? "sign failed");
  }
  return body.ticket;
}

/** POST the file to Cloudinary, reporting progress as it goes. */
export function putFile(
  file: File,
  ticket: UploadTicket,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", ticket.apiKey);
    form.append("timestamp", String(ticket.timestamp));
    form.append("signature", ticket.signature);
    // Must match the signed parameters exactly, or Cloudinary refuses it.
    if (ticket.folder) form.append("folder", ticket.folder);
    form.append("type", ticket.deliveryType);
    if (ticket.publicId) form.append("public_id", ticket.publicId);
    if (ticket.overwrite === false) form.append("overwrite", "false");
    if (ticket.format) form.append("format", ticket.format);

    const request = new XMLHttpRequest();
    request.open("POST", uploadEndpoint(ticket.cloudName));
    request.timeout = 120_000;
    const abortUpload = () => request.abort();
    signal?.addEventListener("abort", abortUpload, { once: true });
    request.addEventListener("loadend", () => signal?.removeEventListener("abort", abortUpload));
    request.addEventListener("timeout", () => reject(new Error("network")));

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });

    request.addEventListener("load", () => {
      try {
        const body = JSON.parse(request.responseText) as {
          secure_url?: string;
          width?: number;
          height?: number;
          public_id?: string; version?: number; signature?: string;
          error?: { message?: string };
        };
        if (request.status >= 200 && request.status < 300 && body.secure_url) {
          resolve({
            url: body.secure_url,
            width: body.width ?? 0,
            height: body.height ?? 0,
            ...(body.public_id && body.version && body.signature ? { receipt: { public_id: body.public_id, version: body.version, signature: body.signature } } : {}),
          });
        } else {
          reject(new Error(body.error?.message ?? "upload failed"));
        }
      } catch {
        reject(new Error("upload failed"));
      }
    });

    request.addEventListener("error", () => reject(new Error("network")));
    request.addEventListener("abort", () => reject(new Error("aborted")));

    if (signal?.aborted) { signal.removeEventListener("abort", abortUpload); reject(new Error("aborted")); }
    else request.send(form);
  });
}

/** The package review uses this same signed uploader for chosen drawings. */
export async function uploadReviewedDrawing(file: File, idToken: string, vip: boolean) {
  const ticket = await requestTicket(idToken, vip);
  return putFile(file, ticket, () => {});
}

/**
 * One image slot: a preview when there is an image, a drop target when not.
 *
 * `onUploaded` receives one URL at a time even when several files are dropped,
 * so a gallery can append each as it lands and a single slot can take the
 * first and ignore the rest.
 */
export function ImageUpload({
  value,
  onUploaded,
  onClear,
  label,
  multiple = false,
  vip = false,
  aspect = "square",
  disabled = false,
  children,
}: {
  /** The current image URL, if any. */
  value?: string;
  onUploaded: (image: UploadedImage) => void;
  onClear?: () => void;
  label: string;
  /** Accept several files in one go, calling `onUploaded` for each. */
  multiple?: boolean;
  /** New VIP assets are authenticated at upload, not hidden later with CSS. */
  vip?: boolean;
  aspect?: "square" | "wide";
  disabled?: boolean;
  /** Extra controls rendered beside the preview, e.g. a kind selector. */
  children?: ReactNode;
}) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);
  const [protectedPreview, setProtectedPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!value?.includes("/image/authenticated/") || !user) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    void user.getIdToken()
      .then((idToken) => fetch("/api/cloudinary/preview", {
        method: "POST",
        headers: { authorization: `Bearer ${idToken}`, "content-type": "application/json" },
        body: JSON.stringify({ source: value }),
        signal: controller.signal,
      }))
      .then(async (response) => {
        if (!response.ok) return;
        objectUrl = URL.createObjectURL(await response.blob());
        if (!controller.signal.aborted) setProtectedPreview(objectUrl);
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setProtectedPreview(null);
    };
  }, [user, value]);

  const busy = state.phase === "busy" || disabled;

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || busy) return;

    if (!user) {
      setState({ phase: "error", message: ui.uploadNoSession });
      return;
    }
    if (!isCloudinaryConfigured) {
      setState({ phase: "error", message: ui.uploadNotConfigured });
      return;
    }

    const chosen = multiple ? Array.from(files) : [files[0]];

    // Checked before the first request so a wrong type, or a file too large
    // even to shrink, is refused instantly rather than after a minute of
    // work on the files before it.
    for (const file of chosen) {
      const problem = describeUploadProblem(file);
      if (problem) {
        setState({ phase: "error", message: problem });
        return;
      }
    }

    setState({ phase: "busy", percent: 0 });
    try {
      const idToken = await user.getIdToken();

      for (const [index, original] of chosen.entries()) {
        // A render over Cloudinary's 10MB ceiling is shrunk here first -
        // see lib/image-shrink.ts. Said on the button, because decoding a
        // 15MB PNG takes a few seconds and a frozen 0% reads as a hang.
        if (needsShrink(original.size)) {
          setState({
            phase: "busy",
            percent: Math.round((index / chosen.length) * 100),
            shrinking: true,
          });
        }
        let file: File;
        try {
          file = await shrinkForUpload(original);
        } catch {
          throw new Error("shrink");
        }

        // A fresh ticket per file: the signature covers one timestamp, and
        // Cloudinary rejects a reused one.
        const ticket = await requestTicket(idToken, vip);
        const uploaded = await putFile(file, ticket, (percent) =>
          setState({
            phase: "busy",
            // Spread across the batch, so ten files read as one progress bar.
            percent: Math.round(((index + percent / 100) / chosen.length) * 100),
          }),
        );
        onUploaded({ ...uploaded, fileName: original.name });
      }
      setState({ phase: "idle" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      setState({
        phase: "error",
        message:
          message === "Not an admin."
            ? ui.uploadNoAccess
            : message === "network"
              ? ui.uploadNetwork
              : message === "shrink"
                ? ui.uploadShrinkFailed
                : ui.uploadFailed,
      });
    } finally {
      // Let the same file be chosen again after a failure.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <FieldLabel>{label}</FieldLabel>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFiles(event.dataTransfer.files);
        }}
        className={cn(
          "mt-1 flex flex-wrap items-center gap-3 rounded-md border p-2 transition-colors",
          dragging
            ? "border-brand-600/60 bg-brand-600/6"
            : "border-rule bg-surface",
        )}
      >
        {/* The preview is the point of the slot: a URL says nothing, a
            photograph says whether it is the right photograph. */}
        {value ? (
          <span
            className={cn(
              "relative shrink-0 overflow-hidden rounded border border-rule bg-surface-2",
              aspect === "wide" ? "h-14 w-24" : "size-14",
            )}
          >
            {/* A plain <img>, deliberately: next/image would optimise a
                thumbnail that Cloudinary is already resizing for us, and it
                would refuse any host not in remotePatterns — which is exactly
                the case the panel needs to be able to display and fix. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={value.includes("/image/authenticated/")
                ? protectedPreview ?? "data:,"
                : thumbnailUrl(value, aspect === "wide" ? 320 : 160)}
              alt=""
              className="size-full object-cover"
            />
          </span>
        ) : (
          <span
            className={cn(
              "flex shrink-0 items-center justify-center rounded border border-dashed border-rule text-petrol/45",
              aspect === "wide" ? "h-14 w-24" : "size-14",
            )}
          >
            <ImagePlus className="size-4" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              busy={state.phase === "busy"}
              icon={<Upload className="size-3.5" />}
            >
              {state.phase === "busy"
                ? state.shrinking
                  ? ui.uploadShrinking
                  : `${state.percent}%`
                : value
                  ? ui.uploadReplace
                  : multiple
                    ? ui.uploadChooseMany
                    : ui.uploadChoose}
            </Button>

            {value && onClear && (
              <Button size="sm" variant="ghost" onClick={onClear} disabled={busy}>
                {ui.remove}
              </Button>
            )}

            {children}
          </div>

          {/* One line under the button: where this image comes from, or the
              hint that a drop works here. */}
          <p className="mt-1.5 truncate text-[0.7rem] text-petrol/70">
            {value ? imageHostLabel(value) : ui.uploadHint}
          </p>

          {state.phase === "busy" && (
            <span className="mt-1.5 block h-0.5 w-full overflow-hidden rounded-full bg-rule">
              <span
                className="block h-full bg-brand-600 transition-[width] duration-200"
                style={{ width: `${state.percent}%` }}
              />
            </span>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          multiple={multiple}
          onChange={(event) => void handleFiles(event.target.files)}
          className="hidden"
        />
      </div>

      {state.phase === "error" && (
        <p className="mt-1 flex items-center gap-1.5 text-[0.72rem] text-danger">
          <AlertTriangle className="size-3.5 shrink-0" />
          {state.message}
        </p>
      )}
    </div>
  );
}
