"use client";

import { useState } from "react";
import { AlertTriangle, Check, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./ui";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";
import { refreshSite } from "./refresh-site";

/**
 * "Clear the cache", as a button a broker can actually reach.
 *
 * Every save in the panel already calls `/api/revalidate` on its own, so this
 * is not how an edit reaches the site. It is for the case that call quietly
 * failed — an expired ID token, the `admins/{uid}` read rule not published
 * yet, a network blip — where the save landed in Firestore and the site is
 * still serving the hour-old prerender. Without this the only remedy is to
 * wait out the window or redeploy, neither of which is something the office
 * can do at 6pm with a client on the phone.
 *
 * It is a secondary action on purpose. Nothing here is destructive, but it
 * costs one slow page load for the next visitor, and a broker who presses it
 * on every visit is a broker who has been told the wrong story about it.
 */
export function RefreshSiteButton({
  size = "sm",
  className,
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">(
    "idle",
  );

  async function run() {
    if (!user || state === "busy") return;
    setState("busy");
    const result = await refreshSite(user);
    setState(result === "refreshed" ? "done" : "failed");
    // Long enough to be read, short enough that the toolbar does not keep a
    // stale verdict from ten minutes ago on screen.
    setTimeout(() => setState("idle"), 4000);
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Button
        size={size}
        onClick={() => void run()}
        disabled={!user || state === "busy"}
        title={ui.refreshSiteHint}
        icon={<RefreshCw className="size-3.5 shrink-0" />}
        busy={state === "busy"}
      >
        <span className="hidden sm:inline">{ui.refreshSite}</span>
        <span className="sm:hidden">{ui.refreshSiteShort}</span>
      </Button>

      {state === "done" && (
        <span className="inline-flex items-center gap-1 text-[0.74rem] text-[#15803d] dark:text-[#6ee7a0]">
          <Check className="size-3.5" />
          <span className="hidden md:inline">{ui.siteRefreshed}</span>
        </span>
      )}
      {state === "failed" && (
        <span className="inline-flex items-center gap-1 text-[0.74rem] text-danger">
          <AlertTriangle className="size-3.5" />
          <span className="hidden md:inline">{ui.refreshFailed}</span>
        </span>
      )}
    </span>
  );
}
