"use client";

import { useEffect, useRef } from "react";
import type { MotionClip } from "@/lib/data";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/*
 * The image underneath remains the poster and error fallback. A source is
 * attached only after hover (fine pointer) or visibility (touch/masthead),
 * and opacity changes only on playing, never on loadedmetadata. The shared
 * touch election prevents a grid from downloading several loops at once.
 */
type Candidate = { ratio: number; setActive: (active: boolean) => void };
const candidates = new Set<Candidate>();
function elect() {
  let winner: Candidate | undefined;
  for (const candidate of candidates) {
    if (candidate.ratio >= 0.55 && (!winner || candidate.ratio > winner.ratio)) winner = candidate;
  }
  for (const candidate of candidates) candidate.setActive(candidate === winner);
}

export function ProjectLoop({ clip, card = false }: { clip: MotionClip; card?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const host = card ? video.closest("article") : video.parentElement;
    if (!host) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    let active = false;
    let hovered = false;
    let failed = false;
    let ratio = 0;
    let scrolled = false;
    const allowed = () => !reduce && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !connection?.saveData && !document.hidden;
    const setActive = (wanted: boolean) => {
      const next = wanted && allowed() && !failed;
      if (active === next) return;
      active = next;
      if (next) {
        if (!video.getAttribute("src")) {
          video.src = window.matchMedia("(max-width: 767px)").matches ? clip.srcSmall : clip.src;
        }
        video.play().catch(() => { video.dataset.playing = "false"; });
      } else {
        video.pause();
        video.dataset.playing = "false";
      }
    };
    const candidate: Candidate = { ratio: 0, setActive };
    const update = () => {
      if (card && !fine.matches) {
        candidates.add(candidate);
        // Initial visibility alone must not spend mobile data on a catalogue
        // load. A scroll elects the card; the detail masthead opens in motion.
        candidate.ratio = allowed() && scrolled ? ratio : 0;
        elect();
      } else {
        candidates.delete(candidate);
        elect();
        setActive(card ? hovered && ratio > 0 : ratio >= 0.2);
      }
    };
    const enter = () => { hovered = true; update(); };
    const leave = () => { hovered = false; update(); };
    const scroll = () => {
      scrolled = true;
      const rect = host.getBoundingClientRect();
      ratio = rect.height > 0 ? Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) / rect.height : 0;
      update();
    };
    const playing = () => { video.dataset.playing = String(active); };
    const error = () => { failed = true; setActive(false); };
    const observer = new IntersectionObserver(([entry]) => {
      ratio = entry.intersectionRatio;
      update();
    }, { threshold: [0, 0.2, 0.55, 0.65, 0.75, 0.85, 1] });
    observer.observe(host);
    host.addEventListener("pointerenter", enter);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("focusin", enter);
    host.addEventListener("focusout", leave);
    document.addEventListener("visibilitychange", update);
    fine.addEventListener("change", update);
    connection?.addEventListener("change", update);
    if (card) window.addEventListener("scroll", scroll, { passive: true });
    video.addEventListener("playing", playing);
    video.addEventListener("error", error);
    return () => {
      observer.disconnect();
      host.removeEventListener("pointerenter", enter);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("focusin", enter);
      host.removeEventListener("focusout", leave);
      document.removeEventListener("visibilitychange", update);
      fine.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      if (card) window.removeEventListener("scroll", scroll);
      video.removeEventListener("playing", playing);
      video.removeEventListener("error", error);
      setActive(false);
      candidates.delete(candidate);
      elect();
    };
  }, [clip.src, clip.srcSmall, card, reduce]);

  return <video ref={ref} data-project-loop data-playing="false" muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}
    className="pointer-events-none absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-700 data-[playing=true]:opacity-100 motion-reduce:transition-none" />;
}
