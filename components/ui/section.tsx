import { cn } from "@/lib/utils";

/**
 * The page shell every section sits in, and the one place its rhythm is set.
 *
 * ## Why this exists
 *
 * The measurements were copied by hand into each section, which is how they
 * drifted: `py-24 lg:py-32` in three places, `py-20 lg:py-24` in four,
 * `py-20 lg:py-28` in one more. At `lg` two neighbours contributed 128px each,
 * so 256px of empty paper fell between the last line of one section and the
 * first of the next — on a 900px screen that is most of a scroll with nothing
 * in it. Measured on the built page, the home route ran 9258px tall.
 *
 * ## The scale
 *
 * 56 / 64 / 80. Adjacent sections meet at 160px on a desktop rather than 256,
 * which is still a clear break between subjects and no longer a void. Anything
 * that needs to breathe more asks for it explicitly rather than by being
 * written differently.
 */
export function Section({
  as: Tag = "section",
  id,
  children,
  className,
  bleed = false,
}: {
  as?: "section" | "div";
  id?: string;
  children: React.ReactNode;
  className?: string;
  /**
   * Skip the centred column, for a section whose own background runs the full
   * width of the window and holds the column itself.
   */
  bleed?: boolean;
}) {
  return (
    <Tag
      id={id}
      className={cn(
        "py-14 sm:py-16 lg:py-20",
        !bleed && "mx-auto w-full max-w-7xl px-5 sm:px-6",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** The centred column on its own, for a `bleed` section's inner wrapper. */
export function SectionInner({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-6", className)}>
      {children}
    </div>
  );
}
