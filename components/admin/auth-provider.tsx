"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { BROKER_FLAG } from "@/components/selection/view-beacon";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getFirebaseAuth } from "@/lib/firebase/auth";

/**
 * Who is signed in.
 *
 * Three states, not two — and the distinction matters more than it looks.
 * `checking` is the moment before Firebase has restored the persisted
 * session, and it is the common case on every reload. Treating it as
 * "signed out" would bounce a signed-in broker to the login screen on
 * every refresh, so the gate waits instead of guessing.
 */
export type AuthState =
  | { status: "checking"; user: null }
  | { status: "authed"; user: User }
  | { status: "anon"; user: null }
  /** No Firebase config in the deployment — nothing can sign in at all. */
  | { status: "unconfigured"; user: null };

type AuthContextValue = AuthState & { signOutNow: () => Promise<void> };

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(
    isFirebaseConfigured
      ? { status: "checking", user: null }
      : { status: "unconfigured", user: null },
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    // The listener fires once with the restored session (or null) and then on
    // every change, so it doubles as the initial read — there is no separate
    // "get current user" call that could race it.
    return onAuthStateChanged(getFirebaseAuth(), (user) => {
      setState(
        user ? { status: "authed", user } : { status: "anon", user: null },
      );
      /*
       * Mark this browser as a broker's, so opening a client's selection
       * here is not counted as the client opening it (see ViewBeacon).
       *
       * Left in place on sign-out, deliberately: it marks the device, not
       * the session. A broker who signs out and then checks a link they sent
       * is still not the client. Same origin as the public site, so the page
       * can read it.
       */
      if (user) {
        try {
          window.localStorage.setItem(BROKER_FLAG, "1");
        } catch {}
      }
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signOutNow: async () => {
        if (isFirebaseConfigured) await signOut(getFirebaseAuth());
      },
    }),
    [state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
