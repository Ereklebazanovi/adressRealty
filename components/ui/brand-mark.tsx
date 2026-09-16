import { cn } from "@/lib/utils";

/**
 * The Address Realty mark as live SVG rather than the PNG, so it can be drawn
 * rather than merely shown.
 *
 * Geometry is lifted verbatim from app/icon.svg. Everything paints in
 * `currentColor` at different opacities, so a single `text-*` class on the
 * parent re-tones the whole mark — which is what lets it sit on the ivory
 * page, on the graphite page and on the dark loader plate unchanged.
 *
 * `pathLength={1}` normalises the curve so a stroke-dashoffset of 1 is
 * "undrawn" and 0 is "complete", with no need to measure the real length.
 */
export function BrandMark({
  className,
  drawn = true,
}: {
  className?: string;
  /** False renders the curve undrawn, for an animation to complete. */
  drawn?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      className={cn("block", className)}
    >
      {/* The construction guide between the two control points. */}
      <line
        x1="35"
        y1="73"
        x2="66"
        y2="26"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.6"
        strokeDasharray="4 4"
        strokeLinecap="round"
        className="mark-guide"
      />

      <path
        d="M35 73 C 58 71, 58 57, 50 50 C 42 43, 43 29, 66 26"
        stroke="currentColor"
        strokeWidth="6.5"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1"
        strokeDashoffset={drawn ? 0 : 1}
        className="mark-curve"
      />

      <circle cx="50" cy="50" r="4.2" fill="currentColor" fillOpacity="0.55" className="mark-mid" />
      <circle cx="35" cy="73" r="5.6" fill="currentColor" className="mark-node mark-node-a" />
      <circle cx="66" cy="26" r="5.6" fill="currentColor" className="mark-node mark-node-b" />
    </svg>
  );
}
