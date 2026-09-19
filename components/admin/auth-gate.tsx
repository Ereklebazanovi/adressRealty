"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/ui/brand-mark";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * The gate in front of every admin page.
 *
 * This is a convenience, not the security boundary — the panel is a static
 * shell and anyone can fetch its HTML. What actually protects the client's
 * pipeline is `firestore.rules`: without an admin grant every query comes
 * back `permission-denied` and the table has nothing to show. Bouncing to
 * the login screen just saves the broker from staring at an error.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // `replace`, not `push`: the login screen should not be something the
    // back button walks into after a successful sign-in.
    if (status === "anon") router.replace("/admin/login");
  }, [status, router]);

  if (status === "authed") return <>{children}</>;

  if (status === "unconfigured") {
    return (
      <Waiting message="Firebase კონფიგურაცია არ არის - გარემოს ცვლადები აკლია." />
    );
  }

  // `checking` is the usual case on a reload, and `anon` shows the same quiet
  // plate for the one frame before the redirect lands.
  return <Waiting message={ui.checking} />;
}

/** The held frame: the mark, undrawn, and one line of type. */
function Waiting({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6">
      <BrandMark className="size-10 text-petrol/30" />
      <p className="text-[0.8rem] tracking-[0.04em] text-petrol/60">
        {message}
      </p>
    </div>
  );
}
