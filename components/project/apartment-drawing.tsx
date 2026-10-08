"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Image from "next/image";
import { Expand, Scan, X, ZoomIn } from "lucide-react";
import { useLocale } from "@/components/site/locale-context";
import { dict } from "@/lib/dictionary";

/**
 * A board drawing needs a quiet, white inspection surface rather than the
 * gallery's photographic backdrop. The original caption travels with it:
 * enlarging an area-matched example must not make it look like an exact plan.
 * Native dialog puts it above the sticky card, traps focus, makes the page
 * inert and returns focus to the drawing.
 *
 * Gubi asked (2026-10-08, a video of two fingers spreading over a Boulevard
 * render) to open a drawing and see it close. A scrollable canvas twice the
 * size was tried first: on a 390 px phone the opened drawing was barely larger
 * than the card's, and the button was the only way in. The canvas now zooms
 * the way a phone's photos do - pinch, drag, tap a room, wheel on a desktop -
 * clamped so an edge of the drawing never leaves the frame.
 */
export function ApartmentDrawing({
  src, title, projectName, details, caption,
}: {
  src: string;
  title: string;
  projectName: string;
  details: string;
  caption?: string;
}) {
  const { t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const captionId = useId();
  const [open, setOpen] = useState(false);
  const alt = [projectName, title, caption].filter(Boolean).join(" - ");
  const unoptimized = src.startsWith("/api/vip-media/");

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <figure className="mt-5">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={title + " - " + t(dict.detail.planZoom)}
          onClick={() => setOpen(true)}
          className="group relative block aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-lg border border-rule bg-white transition-colors hover:border-brand-600/50"
        >
          <Image src={src} unoptimized={unoptimized} alt={alt} fill
            sizes="(min-width: 1024px) 360px, 90vw" className="object-contain p-3" />
          <span aria-hidden="true" className="absolute right-3 bottom-3 inline-flex size-10 items-center justify-center rounded-xl border border-rule bg-surface/95 text-petrol shadow-sm transition-colors group-hover:border-brand-600/50 group-hover:text-brand-600">
            <Expand className="size-4" />
          </span>
        </button>
        {caption && <figcaption className="mt-1.5 text-[0.72rem] text-petrol/70">{caption}</figcaption>}
      </figure>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={caption ? captionId : undefined}
        onClose={() => setOpen(false)}
        onCancel={() => setOpen(false)}
        onClick={(event) => {
          // Only the backdrop closes it; dragging across the drawing does not.
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false);
        }}
        className="fixed inset-0 m-auto h-[min(92dvh,54rem)] max-h-none w-[calc(100%-1rem)] max-w-6xl overflow-hidden rounded-2xl border border-rule bg-ivory p-0 text-petrol shadow-2xl backdrop:bg-scrim/75 backdrop:backdrop-blur-md sm:w-[calc(100%-4rem)] sm:rounded-3xl"
      >
        {open && (
          <div className="flex h-full min-h-0 flex-col">
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-rule px-5 py-3.5 sm:px-8 sm:py-5">
              <div className="min-w-0">
                <p className="truncate text-[0.72rem] tracking-[0.08em] text-petrol/70">{projectName}</p>
                <h3 id={titleId} className="mt-1 font-display text-xl sm:text-2xl">{title}</h3>
                <p className="mt-1 text-[0.76rem] text-petrol/80">{details}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label={t(dict.detail.close)}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-rule bg-surface text-petrol transition-colors hover:border-brand-600/50 hover:text-brand-600">
                <X className="size-5" />
              </button>
            </header>
            <DrawingCanvas src={src} alt={alt} unoptimized={unoptimized} caption={caption} captionId={captionId} />
          </div>
        )}
      </dialog>
    </>
  );
}

const MAX_SCALE = 5;
const TAP_SCALE = 2.5;
type View = { scale: number; x: number; y: number };
const FIT: View = { scale: 1, x: 0, y: 0 };

/** Keeps the drawing covering its frame: at scale s the content is s times
 * the frame, so its offset lies between frame - s*frame and 0. */
function clamp(view: View, width: number, height: number): View {
  const scale = Math.min(MAX_SCALE, Math.max(1, view.scale));
  return {
    scale,
    x: Math.min(0, Math.max(width - width * scale, view.x)),
    y: Math.min(0, Math.max(height - height * scale, view.y)),
  };
}

function DrawingCanvas({ src, alt, unoptimized, caption, captionId }: {
  src: string; alt: string; unoptimized: boolean; caption?: string; captionId: string;
}) {
  const { t } = useLocale();
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(FIT);
  // Animate button and tap zooms; a finger-driven change follows the finger.
  const [glide, setGlide] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ view: View; mid: { x: number; y: number }; distance: number; moved: boolean } | null>(null);
  const zoomed = view.scale > 1.01;

  function size() {
    const box = frame.current?.getBoundingClientRect();
    return { left: box?.left ?? 0, top: box?.top ?? 0, width: box?.width ?? 1, height: box?.height ?? 1 };
  }

  /** Scale to `scale` with the frame point `at` staying where it is, or, for
   * a tap, moving to the middle so the tapped room is what fills the view. */
  function zoomTo(scale: number, at: { x: number; y: number }, centre: boolean, from = view) {
    const { width, height } = size();
    const content = { x: (at.x - from.x) / from.scale, y: (at.y - from.y) / from.scale };
    const target = centre ? { x: width / 2, y: height / 2 } : at;
    return clamp({ scale, x: target.x - content.x * scale, y: target.y - content.y * scale }, width, height);
  }

  function local(event: { clientX: number; clientY: number }) {
    const { left, top } = size();
    return { x: event.clientX - left, y: event.clientY - top };
  }

  function start() {
    const points = [...pointers.current.values()];
    const mid = points.length > 1
      ? { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
      : points[0];
    const distance = points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0;
    gesture.current = { view, mid, distance, moved: gesture.current?.moved ?? false };
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    // Capture keeps a drag alive past the frame's edge. It refuses a pointer
    // the browser no longer tracks; the gesture then works without it.
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    if (!pointers.current.size) gesture.current = null;
    pointers.current.set(event.pointerId, local(event));
    setGlide(false);
    start();
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    pointers.current.set(event.pointerId, local(event));
    const points = [...pointers.current.values()], g = gesture.current;
    const { width, height } = size();
    if (points.length > 1) {
      const mid = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const scale = g.view.scale * (g.distance ? distance / g.distance : 1);
      const content = { x: (g.mid.x - g.view.x) / g.view.scale, y: (g.mid.y - g.view.y) / g.view.scale };
      g.moved = true;
      setView(clamp({ scale, x: mid.x - content.x * scale, y: mid.y - content.y * scale }, width, height));
    } else {
      const dx = points[0].x - g.mid.x, dy = points[0].y - g.mid.y;
      if (Math.hypot(dx, dy) > 6) g.moved = true;
      if (g.moved) setView(clamp({ ...g.view, x: g.view.x + dx, y: g.view.y + dy }, width, height));
    }
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const tap = pointers.current.size === 1 && !gesture.current?.moved;
    pointers.current.delete(event.pointerId);
    if (tap) {
      setGlide(true);
      setView(zoomed ? FIT : zoomTo(TAP_SCALE, local(event), true));
      gesture.current = null;
    } else if (pointers.current.size) start();
    else gesture.current = null;
  }

  // Wheel needs a non-passive listener to keep the page from scrolling under it.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    function onWheel(event: WheelEvent) {
      event.preventDefault();
      setGlide(false);
      setView((current) => zoomTo(current.scale * Math.exp(-event.deltaY / 400), local(event), false, current));
    }
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  });

  return (
    <>
      <div className="min-h-0 flex-1 p-2 sm:p-5">
        <div
          ref={frame}
          role="region"
          aria-label={t(dict.availability.layout)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`relative h-full touch-none overflow-hidden rounded-xl border border-rule bg-white select-none ${zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        >
          <div
            className={`absolute inset-0 origin-top-left ${glide ? "transition-transform duration-300 ease-out" : ""}`}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
          >
            {/* Sized for the close look from the start: swapping the source
                mid-zoom would flash a blurred drawing under the fingers. */}
            <Image src={src} unoptimized={unoptimized} alt={alt} fill draggable={false}
              sizes="(min-width: 1280px) 2300px, 200vw" className="object-contain p-2 sm:p-5" />
          </div>
          {!zoomed && (
            <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full border border-rule bg-surface/95 px-3 py-1.5 text-[0.72rem] text-petrol/80 shadow-sm">
              {t(dict.detail.planPinch)}
            </p>
          )}
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 pb-4 sm:px-8 sm:pb-5">
        <p id={captionId} className="min-w-0 flex-1 text-[0.76rem] text-petrol/70">{caption}</p>
        <button type="button" aria-pressed={zoomed}
          onClick={() => { const { width, height } = size(); setGlide(true); setView(zoomed ? FIT : zoomTo(TAP_SCALE, { x: width / 2, y: height / 2 }, true)); }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-rule bg-surface px-4 text-[0.78rem] font-medium text-petrol transition-colors hover:border-brand-600/50 hover:text-brand-600">
          {zoomed ? <Scan className="size-4" /> : <ZoomIn className="size-4" />}
          {t(zoomed ? dict.detail.planFit : dict.detail.planEnlarge)}
        </button>
      </footer>
    </>
  );
}
