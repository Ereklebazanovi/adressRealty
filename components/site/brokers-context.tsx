"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Broker } from "@/lib/brokers";

/**
 * The active brokers, for every client component on the public site - the
 * call-back form offers them, the project page shows its own.
 *
 * Read once in the locale layout (`readBrokers`, cached like the settings)
 * and provided here, rather than threaded as props through the three places
 * the form appears. An empty list is the ordinary state until the office adds
 * somebody, and every consumer treats it as "nothing to offer".
 */
const BrokersContext = createContext<Broker[]>([]);

export function BrokersProvider({
  brokers,
  children,
}: {
  brokers: Broker[];
  children: ReactNode;
}) {
  return <BrokersContext.Provider value={brokers}>{children}</BrokersContext.Provider>;
}

export function useBrokers(): Broker[] {
  return useContext(BrokersContext);
}
