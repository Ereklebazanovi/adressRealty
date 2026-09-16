"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { dict } from "@/lib/dictionary";
import { whatsappLink } from "@/lib/site";
import { useLocale } from "./locale-context";

/** Mobile-only shortcut; appears once the hero has scrolled away. */
export function WhatsAppFab() {
  const { t } = useLocale();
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
          href={whatsappLink(t(dict.contact.enquiry))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t(dict.header.whatsappConsult)}
          initial={{ opacity: 0, scale: 0.8, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.8, y: 12 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed right-5 bottom-5 z-40 inline-flex size-13 items-center justify-center rounded-full bg-brand-500 text-cream ring-1 ring-white/10 ring-inset shadow-[0_12px_32px_-10px_rgba(0,0,0,0.9)] sm:hidden"
        >
          <WhatsAppIcon className="size-6" />
        </motion.a>
      )}
    </AnimatePresence>
  );
}
