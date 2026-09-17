"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { useLocale } from "./locale-context";
import { useSettings } from "./settings-context";
import { useLeadCapture } from "./use-lead-capture";

/** Mobile-only shortcut; appears once the hero has scrolled away. */
export function WhatsAppFab() {
  const { t } = useLocale();
  const captureLead = useLeadCapture();
  const { wa } = useSettings();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.a
          href={wa(t(dict.contact.enquiry))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t(dict.header.whatsappConsult)}
          onClick={() =>
            captureLead({
              channel: "whatsapp",
              placement: "fab",
              message: t(dict.contact.enquiry),
            })
          }
          initial={{ opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 12 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed right-5 bottom-5 z-40 inline-flex size-13 items-center justify-center rounded-full bg-brand-600 text-on-brand shadow-[0_12px_28px_-10px_rgba(40,28,18,0.35)] sm:hidden"
        >
          <WhatsAppIcon className="size-6" />
        </motion.a>
      )}
    </AnimatePresence>
  );
}
