"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The panel's primitives.
 *
 * Every button, badge, card and table cell in /admin comes from here. Before
 * this file each screen wrote its own: the leads table and the projects table
 * had a private `Th`/`Td`/`Notice` apiece, and there were five spellings of a
 * button — which is how "delete project" ended up painted in exactly the
 * brand colour that everywhere else means "press this".
 *
 * Two fixed dimensions hold the panel together:
 *
 *  - **One control height.** `md` is 36px and `sm` is 32px, and inputs,
 *    selects and buttons all sit on them. A toolbar lines up because the
 *    controls are the same height, not because someone tuned a padding.
 *  - **One meaning per colour.** Terracotta is the primary action, red is
 *    destructive, everything else is ink on a surface. A screen with two
 *    terracotta buttons on it is a bug in that screen.
 */

/* -------------------------------- buttons -------------------------------- */

export type ButtonVariant =
  /** The one action the screen exists for. At most one per view. */
  | "primary"
  /** Everything else that writes or navigates. The default. */
  | "secondary"
  /** Low-weight, inside a row or a toolbar that is already busy. */
  | "ghost"
  /** Opens a destructive flow. Outlined: it is not the thing to press. */
  | "danger"
  /** Confirms one. The only solid red in the panel. */
  | "dangerSolid";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand-600 text-on-brand hover:bg-brand-700",
  secondary:
    "border border-rule bg-surface text-petrol/85 hover:border-petrol/35 hover:bg-surface-2 hover:text-petrol",
  ghost: "text-petrol/70 hover:bg-petrol/6 hover:text-petrol",
  danger:
    "border border-danger/45 bg-danger/6 text-danger hover:bg-danger/12",
  dangerSolid: "bg-danger text-on-danger hover:bg-danger/90",
};

const SIZES = {
  sm: "h-8 gap-1.5 rounded-md px-2.5 text-[0.78rem]",
  md: "h-9 gap-2 rounded-md px-3.5 text-[0.82rem]",
} as const;

const BUTTON_BASE =
  "inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-45";

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: keyof typeof SIZES = "md",
  className?: string,
) {
  return cn(BUTTON_BASE, SIZES[size], VARIANTS[variant], className);
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  busy = false,
  children,
  className,
  ...rest
}: ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
  /** Leading glyph. Swapped for a spinner while `busy`. */
  icon?: ReactNode;
  busy?: boolean;
}) {
  return (
    <button
      // Defaults to a plain button: a form in this panel has exactly one
      // submit control, and it passes `type="submit"` explicitly.
      type="button"
      className={buttonClass(variant, size, className)}
      {...rest}
    >
      {busy ? <Loader2 className="size-3.5 shrink-0 animate-spin" /> : icon}
      {children}
    </button>
  );
}

/** A `next/link` wearing a button. Same sizes, same meanings. */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon,
  children,
  className,
  ...rest
}: ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: keyof typeof SIZES;
  icon?: ReactNode;
}) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
    </Link>
  );
}

/**
 * A square button carrying only a glyph.
 *
 * `label` is mandatory and becomes both the accessible name and the tooltip:
 * an icon-only control with neither is a guess, and the row actions in the
 * projects table are all icon-only for width.
 */
export function IconButton({
  label,
  icon,
  variant = "secondary",
  className,
  ...rest
}: Omit<ComponentProps<"button">, "children"> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        BUTTON_BASE,
        "size-8 rounded-md",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}

/** The same square, as a client-side route — "edit". */
export function IconNavLink({
  label,
  icon,
  variant = "secondary",
  className,
  ...rest
}: Omit<ComponentProps<typeof Link>, "children"> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <Link
      aria-label={label}
      title={label}
      className={cn(
        BUTTON_BASE,
        "size-8 rounded-md",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {icon}
    </Link>
  );
}

/**
 * The same square, as a plain anchor.
 *
 * For a destination outside the panel — the public site sits behind the other
 * root layout, so it has to be a document load rather than a client
 * navigation, and it opens in its own tab.
 */
export function IconLink({
  label,
  icon,
  variant = "secondary",
  className,
  ...rest
}: Omit<ComponentProps<"a">, "children"> & {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <a
      aria-label={label}
      title={label}
      className={cn(
        BUTTON_BASE,
        "size-8 rounded-md",
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {icon}
    </a>
  );
}

/* -------------------------------- badges --------------------------------- */

/**
 * Status colours.
 *
 * Hue carries the meaning, so the five are as far apart on the wheel as five
 * readable colours get. Written out in full rather than composed at runtime:
 * Tailwind v4 finds classes by scanning source text, and `bg-${hue}/10`
 * produces nothing in the stylesheet.
 *
 * Both halves of each pair are checked against the panel's own ground -
 * #f5f7f9 in light, #141b23 in dark - rather than against the site's cream.
 */
export const TONES = {
  neutral: "border-rule bg-petrol/5 text-petrol/75",
  info: "border-[#1d4ed8]/30 bg-[#1d4ed8]/10 text-[#1d4ed8] dark:border-[#7aa7f7]/35 dark:bg-[#7aa7f7]/12 dark:text-[#9dbdf9]",
  purple:
    "border-[#6d28d9]/30 bg-[#6d28d9]/10 text-[#6d28d9] dark:border-[#b794f6]/35 dark:bg-[#b794f6]/12 dark:text-[#c4a8f8]",
  amber:
    "border-[#92400e]/30 bg-[#92400e]/10 text-[#92400e] dark:border-[#e5b64a]/35 dark:bg-[#e5b64a]/12 dark:text-[#eec872]",
  positive:
    "border-[#15803d]/30 bg-[#15803d]/10 text-[#15803d] dark:border-[#4ade80]/35 dark:bg-[#4ade80]/12 dark:text-[#6ee7a0]",
  danger: "border-danger/35 bg-danger/8 text-danger",
} as const;

export type Tone = keyof typeof TONES;

/** The dot that goes inside a badge, or alone in a dense cell. */
export const DOTS: Record<Tone, string> = {
  neutral: "bg-petrol/35",
  info: "bg-[#1d4ed8] dark:bg-[#7aa7f7]",
  purple: "bg-[#6d28d9] dark:bg-[#b794f6]",
  amber: "bg-[#92400e] dark:bg-[#e5b64a]",
  positive: "bg-[#15803d] dark:bg-[#4ade80]",
  danger: "bg-danger",
};

export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className,
  title,
}: {
  tone?: Tone;
  /** Adds the tone's dot, for a badge that has to read at a glance. */
  dot?: boolean;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[0.7rem] font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", DOTS[tone])} />}
      {children}
    </span>
  );
}

/* -------------------------------- surfaces -------------------------------- */

/** The panel's one container: a hairline box on the raised surface. */
export function Card({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  /** Off for a card whose child is a table or a list of its own rows. */
  padded?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-rule bg-surface",
        padded && "p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * A titled group inside a form.
 *
 * The heading is a plain bold line rather than a letter-spaced eyebrow: at
 * 0.18em tracking a Georgian word is hard to read and takes twice the width,
 * and a form with six of them stacked reads as six banners.
 *
 * Collapsible when `onToggle` is given, and the project form gives it. Six
 * panels open at once is around forty controls on one screen, which is not a
 * form so much as a wall — and the broker who has just filled in the facts
 * has no reason to keep looking at them while writing the description. The
 * summary line is what makes a closed panel usable: it says what is inside
 * without opening it.
 */
export function SectionCard({
  icon,
  title,
  hint,
  aside,
  children,
  className,
  id,
  open = true,
  onToggle,
  summary,
  status,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Anchor for the form's section nav to scroll to. */
  id?: string;
  open?: boolean;
  /** Omit to render a plain, always-open panel. */
  onToggle?: () => void;
  /** One line describing the contents, shown only while closed. */
  summary?: string;
  /** A dot beside the title: where this panel stands. */
  status?: Tone;
}) {
  const collapsible = typeof onToggle === "function";

  const heading = (
    <h2 className="flex items-center gap-2 text-[0.82rem] font-semibold text-petrol">
      {status && (
        <span
          className={cn("size-1.5 shrink-0 rounded-full", DOTS[status])}
        />
      )}
      {icon && <span className="shrink-0 text-brand-600">{icon}</span>}
      {title}
    </h2>
  );

  return (
    <section
      id={id}
      className={cn(
        "rounded-lg border border-rule bg-surface",
        // The anchor sits under a sticky header and a sticky nav, so a scroll
        // to it has to stop short of both or the title lands behind them.
        id && "scroll-mt-28",
        className,
      )}
    >
      <header
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 px-4 py-2.5",
          open ? "border-b border-rule" : "",
        )}
      >
        <div className="min-w-0 flex-1">
          {collapsible ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              className="group flex w-full items-center gap-2 text-left"
            >
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 text-petrol/70 transition-transform group-hover:text-petrol/70",
                  open ? "" : "-rotate-90",
                )}
              />
              {heading}
            </button>
          ) : (
            heading
          )}

          {/* The hint belongs to an open panel; the summary replaces it when
              the panel is shut, so a closed row still says something. */}
          {open && hint && (
            <p className="mt-0.5 text-[0.72rem] leading-snug text-petrol/80">
              {hint}
            </p>
          )}
          {!open && summary && (
            <p className="mt-0.5 truncate text-[0.72rem] leading-snug text-petrol/70">
              {summary}
            </p>
          )}
        </div>
        {/* An aside is a control for the contents, so it goes away with them. */}
        {open && aside}
      </header>
      {open && <div className="p-4">{children}</div>}
    </section>
  );
}

/**
 * The bar at the top of every screen: what this is, and what can be done to it.
 *
 * Actions live here rather than at the bottom of a list, so they are in the
 * same place on all four screens.
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule pb-3">
      <div className="min-w-0">
        <h1 className="text-[1.05rem] leading-tight font-semibold tracking-tight text-petrol">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-2xl text-[0.78rem] leading-relaxed text-petrol/80">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}

/* --------------------------------- tables --------------------------------- */

/**
 * The scroll frame around a table.
 *
 * A table that reflows into cards below `sm` is two layouts to keep in step,
 * so these scroll instead and the narrowest columns are dropped with
 * `hidden sm:table-cell` on the ones that can afford to go.
 */
export function TableFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-lg border border-rule bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Table({
  children,
  minWidth = "44rem",
}: {
  children: ReactNode;
  minWidth?: string;
}) {
  return (
    <table
      style={{ minWidth }}
      className="w-full border-collapse text-left text-[0.8rem]"
    >
      {children}
    </table>
  );
}

export function Th({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "border-b border-rule bg-surface-2 px-3 py-2 text-[0.68rem] font-semibold tracking-[0.08em] text-petrol/80 uppercase",
        className,
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <td className={cn("px-3 py-2 align-top", className)}>{children}</td>;
}

/** One body row. `last:border-b-0` so the frame's own edge is the last line. */
export const ROW =
  "border-b border-rule/60 transition-colors last:border-b-0 hover:bg-surface-2/70";

/* -------------------------------- messages -------------------------------- */

/**
 * The held plate for loading, empty and permission-denied states.
 *
 * `action` exists because an empty screen that only describes itself is a
 * dead end: "there are no contacts yet" is true and leaves the broker to
 * work out that contacts live on another page and are only ever entered by
 * hand. Where there is a next step, it belongs here, next to the sentence
 * that made the broker look for one.
 */
export function EmptyState({
  text,
  action,
}: {
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-rule bg-surface px-4 py-10 text-center text-[0.8rem] text-petrol/80">
      <p className="max-w-md leading-relaxed">{text}</p>
      {action}
    </div>
  );
}

/* ---------------------------------- steps --------------------------------- */

/**
 * A numbered step, for a screen that is a sequence rather than a form.
 *
 * The offer screen earned this. It had two identical segmented bars stacked
 * on top of each other, a card of fields under them and the send button
 * somewhere below that - four controls that look equally important and no
 * statement anywhere about which to touch first. A broker's report was that
 * they could not tell what the screen wanted.
 *
 * Numbers fix that and are honest here: this genuinely is an order. Choose
 * who, choose what, read it, send it - and the reading has to come before the
 * sending, which is why step three is the preview and the button lives under
 * it rather than beside the fields.
 */
export function Step({
  n,
  title,
  hint,
  children,
  className,
}: {
  n: number;
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col", className)}>
      <div className="flex items-baseline gap-2.5">
        <span className="inline-flex size-5 shrink-0 translate-y-0.5 items-center justify-center rounded-full bg-brand-600/12 text-[0.68rem] font-semibold text-brand-700 tabular-nums">
          {n}
        </span>
        <h2 className="text-[0.92rem] font-semibold text-petrol">{title}</h2>
      </div>
      {hint && (
        <p className="mt-1 ml-7.5 text-[0.75rem] leading-relaxed text-petrol/70">
          {hint}
        </p>
      )}
      <div className="mt-2.5 flex flex-col gap-3">{children}</div>
    </section>
  );
}

/**
 * A labelled row of mutually exclusive choices.
 *
 * The label is the fix: two unlabelled segmented bars in a column are two
 * identical objects, and a broker has to press one to find out what it does.
 * "Channel" over the first and "Addressee" over the second turns them into
 * two questions with answers.
 */
export function ChoiceRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[0.72rem] font-medium text-petrol/80">
        {label}
      </span>
      <div className="flex gap-1 rounded-lg border border-rule bg-surface p-1">
        {children}
      </div>
    </div>
  );
}

/* ------------------------------- segmented -------------------------------- */

/**
 * A set of mutually exclusive views of one list.
 *
 * The track is what carries the meaning: free-floating chips read as filters
 * that could be combined, and these never can. Used for the status funnel and
 * the channel filter, which is why it lives here rather than beside either.
 */
export function Segmented({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "inline-flex flex-wrap items-center gap-0.5 rounded-md border border-rule bg-surface-2 p-0.5",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One segment. The count is part of the label, not decoration: "ახალი 0" is
 * the answer to a question the broker asked by looking at the row.
 */
export function Chip({
  active,
  onClick,
  label,
  count,
  dot,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  /** Omitted where the segment is a view rather than a subset. */
  count?: number;
  /** A tone dot, for the status funnel. */
  dot?: string;
  /** A glyph, for the channel filter — the icon is what the eye lands on. */
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded px-2 text-[0.75rem] transition-colors",
        active
          ? "bg-surface font-medium text-petrol shadow-sm"
          : "text-petrol/80 hover:text-petrol/90",
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", dot)} />}
      {icon}
      {label}
      {count !== undefined && (
        <span className="text-petrol/70 tabular-nums">{count}</span>
      )}
    </button>
  );
}

export type CalloutTone = "info" | "danger" | "success";

const CALLOUTS: Record<CalloutTone, string> = {
  info: "border-rule bg-surface-2 text-petrol/70",
  danger: "border-danger/35 bg-danger/6 text-danger",
  success:
    "border-[#15803d]/30 bg-[#15803d]/8 text-[#15803d] dark:border-[#4ade80]/30 dark:bg-[#4ade80]/10 dark:text-[#6ee7a0]",
};

/** One line of explanation or one line of trouble, on a tinted rule. */
export function Callout({
  tone = "info",
  icon,
  children,
  className,
}: {
  tone?: CalloutTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2 text-[0.76rem] leading-relaxed",
        CALLOUTS[tone],
        className,
      )}
    >
      {icon && <span className="mt-px shrink-0">{icon}</span>}
      <span className="min-w-0">{children}</span>
    </p>
  );
}
