"use client";

import { useState } from "react";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { BROKER_LANGUAGES, type Broker } from "@/lib/brokers";
import { dict } from "@/lib/dictionary";
import { cn } from "@/lib/utils";
import { useLocale } from "./locale-context";

/**
 * A broker as a visitor meets them: a face, a name in the visitor's script,
 * what they do, and the languages they speak - named in each language's own
 * words, so an Israeli buyer finds "עברית" without reading English.
 *
 * No contact details: every route to the office stays the office's, which is
 * how the office sees every enquiry (see lib/brokers.ts).
 */
export function BrokerCard({ broker, className }: { broker: Broker; className?: string }) {
  const { t } = useLocale();
  const role = t(broker.role);
  return (
    <div className={cn("flex items-center gap-4 rounded-2xl border border-rule bg-surface p-4", className)}>
      <BrokerAvatar broker={broker} size={64} />
      <div className="min-w-0">
        <p className="font-display text-[1.2rem] leading-snug text-petrol">{t(broker.name)}</p>
        {role && <p className="mt-0.5 text-[0.84rem] text-petrol/80">{role}</p>}
        {broker.languages.length > 0 && (
          <p className="mt-1.5 text-[0.78rem] text-petrol/70">
            <span className="sr-only">{t(dict.brokers.languages)}: </span>
            {broker.languages.map((code) => BROKER_LANGUAGES[code]).join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * The photograph in a circle, or a quiet placeholder until there is one - or
 * when the one stored stops loading: a broken image would print its alt text
 * across the circle, which reads as the site being broken rather than the
 * photograph missing.
 */
export function BrokerAvatar({ broker, size }: { broker: Broker; size: number }) {
  const { t } = useLocale();
  const [failed, setFailed] = useState(false);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-rule bg-surface-2 text-petrol/70"
      style={{ width: size, height: size }}
    >
      {broker.photo && !failed ? (
        <Image
          src={broker.photo}
          alt={t(broker.name)}
          fill
          sizes={`${size * 2}px`}
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <UserRound className="size-1/2" />
      )}
    </span>
  );
}
