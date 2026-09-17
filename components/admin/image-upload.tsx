"use client";

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ImagePlus, Loader2, Upload } from "lucide-react";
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
import { cn } from "@/lib/utils";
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
  | { phase: "busy"; percent: number }
  | { phase: "error"; message: string };

/** Ask the server for a ticket. One per file — the timestamp is part of it. */
async function requestTicket(idToken: string): Promise<UploadTicket> {
  const response = await fetch("/api/cloudinary/sign", {
    method: "POST",
    headers: { authorization: `Bearer ${idToken}` },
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
function putFile(
  file: File,
  ticket: UploadTicket,
  onProgress: (percent: number) => void,
): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", ticket.apiKey);
    form.append("timestamp", String(ticket.timestamp));
    form.append("signature", ticket.signature);
    // Must match the signed parameters exactly, or Cloudinary refuses it.
    form.append("folder", ticket.folder);

    const request = new XMLHttpRequest();
    request.open("POST", uploadEndpoint(ticket.cloudName));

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
          error?: { message?: string };
        };
        if (request.status >= 200 && request.status < 300 && body.secure_url) {
          resolve({
            url: body.secure_url,
            width: body.width ?? 0,
            height: body.height ?? 0,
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

    request.send(form);
  });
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
  aspect?: "square" | "wide";
  disabled?: boolean;
  /** Extra controls rendered beside the preview, e.g. a kind selector. */
  children?: ReactNode;
}) {
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);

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

    // Checked before the first request so a 30MB file is refused instantly
    // rather than after a minute of uploading.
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

      for (const [index, file] of chosen.entries()) {
        // A fresh ticket per file: the signature covers one timestamp, and
        // Cloudinary rejects a reused one.
        const ticket = await requestTicket(idToken);
        const uploaded = await putFile(file, ticket, (percent) =>
          setState({
            phase: "busy",
            // Spread across the batch, so ten files read as one progress bar.
            percent: Math.round(((index + percent / 100) / chosen.length) * 100),
          }),
        );
        onUploaded(uploaded);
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
              : ui.uploadFailed,
      });
    } finally {
      // Let the same file be chosen again after a failure.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <p className="eyebrow text-[0.625rem] text-petrol/70">{label}</p>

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
          "mt-2.5 flex flex-wrap items-center gap-4 rounded-xl border px-4 py-4 transition-colors duration-300",
          dragging
            ? "border-brand-600/50 bg-brand-600/[0.06]"
            : "border-rule bg-ivory/60",
        )}
      >
        {/* The preview is the point of the slot: a URL says nothing, a
            photograph says whether it is the right photograph. */}
        {value ? (
          <span
            className={cn(
              "relative shrink-0 overflow-hidden rounded-lg border border-rule bg-surface-2",
              aspect === "wide" ? "h-20 w-32" : "size-20",
            )}
          >
            {/* A plain <img>, deliberately: next/image would optimise a
                thumbnail that Cloudinary is already resizing for us, and it
                would refuse any host not in remotePatterns — which is exactly
                the case the panel needs to be able to display and fix. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnailUrl(value, aspect === "wide" ? 320 : 160)}
              alt=""
              className="size-full object-cover"
            />
          </span>
        ) : (
          <span
            className={cn(
              "flex shrink-0 items-center justify-center rounded-lg border border-dashed border-rule text-petrol/35",
              aspect === "wide" ? "h-20 w-32" : "size-20",
            )}
          >
            <ImagePlus className="size-5" />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg border border-rule bg-surface px-3.5 py-2 text-[0.78rem] text-petrol/85 transition-colors duration-300 hover:border-brand-600/40 hover:text-brand-700 disabled:opacity-50"
            >
              {state.phase === "busy" ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Upload className="size-3.5" />
              )}
              {state.phase === "busy"
                ? `${state.percent}%`
                : value
                  ? ui.uploadReplace
                  : multiple
                    ? ui.uploadChooseMany
                    : ui.uploadChoose}
            </button>

            {value && onClear && (
              <button
                type="button"
                onClick={onClear}
                disabled={busy}
                className="rounded-lg border border-rule px-3 py-2 text-[0.78rem] text-petrol/60 transition-colors duration-300 hover:border-brand-600/40 hover:text-brand-700 disabled:opacity-50"
              >
                {ui.remove}
              </button>
            )}

            {children}
          </div>

          {/* One line under the button: where this image comes from, or the
              hint that a drop works here. */}
          <p className="mt-2 truncate text-[0.72rem] text-petrol/50">
            {value ? imageHostLabel(value) : ui.uploadHint}
          </p>

          {state.phase === "busy" && (
            <span className="mt-2 block h-0.5 w-full overflow-hidden rounded-full bg-rule">
              <motion.span
                className="block h-full bg-brand-600"
                initial={{ width: 0 }}
                animate={{ width: `${state.percent}%` }}
                transition={{ duration: 0.2 }}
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

      <AnimatePresence>
        {state.phase === "error" && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-2 overflow-hidden pt-2 text-[0.74rem] text-brand-700"
          >
            <AlertTriangle className="size-3.5 shrink-0" />
            {state.message}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
