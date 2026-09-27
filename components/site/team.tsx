"use client";

import { dict } from "@/lib/dictionary";
import { SectionHeading } from "@/components/ui/section-heading";
import { Reveal } from "@/components/ui/reveal";
import { BrokerCard } from "./broker-card";
import { useBrokers } from "./brokers-context";
import { useLocale } from "./locale-context";

/**
 * The team on the About page: every active broker, from the panel. Nothing
 * at all while there is nobody - an About page that says "our team" over an
 * empty grid is worse than one that does not mention a team.
 */
export function Team() {
  const { t } = useLocale();
  const brokers = useBrokers();
  if (brokers.length === 0) return null;

  return (
    <section className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-6 sm:py-16 lg:py-20">
      <SectionHeading eyebrow="Address Realty" title={t(dict.brokers.teamTitle)} />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {brokers.map((broker, index) => (
          <Reveal key={broker.id} delay={index % 3}>
            <BrokerCard broker={broker} className="h-full" />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
