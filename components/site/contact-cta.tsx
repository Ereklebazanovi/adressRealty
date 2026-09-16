import { ArrowUpRight, Clock, Phone } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { WhatsAppIcon } from "@/components/ui/whatsapp-icon";
import { site } from "@/lib/site";

export function ContactCta() {
  return (
    <section id="contact" className="mx-auto w-full max-w-7xl px-5 pb-24 sm:px-6 lg:pb-32">
      <Reveal className="grain relative isolate overflow-hidden rounded-3xl border border-white/10 bg-ink-850 px-6 py-16 sm:px-12 lg:px-16 lg:py-20">
        {/* A single warm bloom behind the copy — the only strong colour on the page. */}
        <div className="absolute -top-40 left-1/2 -z-10 size-[34rem] -translate-x-1/2 rounded-full bg-brand-500/12 blur-[120px]" />

        <div className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-3.5">
            <span className="h-px w-10 bg-brand-500" />
            <span className="eyebrow text-brand-200/90">Direct Contact</span>
            <span className="h-px w-10 bg-brand-500" />
          </div>

          <h2 className="mt-7 font-display text-[1.9rem] leading-[1.15] font-medium tracking-[-0.01em] text-white text-balance sm:text-4xl lg:text-[2.6rem]">
            მოგვწერეთ <span className="whitespace-nowrap">WhatsApp-ზე</span> და
            მიიღეთ შერჩევა თქვენს ბიუჯეტზე
          </h2>

          <p className="mt-6 text-[0.95rem] leading-relaxed text-white/55">
            გვითხარით ბიუჯეტი და მიზანი — საცხოვრებლად თუ ინვესტიციისთვის — და
            გამოგიგზავნით კონკრეტულ ლოტებს ფასებით, გეგმებით და უკუგების
            გათვლით. კონსულტაცია უფასოა.
          </p>

          <div className="mt-11 flex flex-col items-stretch justify-center gap-3 sm:flex-row">
            <a
              href={site.whatsappWithText}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-center gap-3 rounded-xl bg-brand-500 px-6 py-4.5 font-medium tracking-wide text-cream transition-all duration-300 hover:bg-brand-400 hover:shadow-[0_18px_50px_-12px_rgba(193,94,54,0.8)] sm:px-8"
            >
              <WhatsAppIcon className="size-[1.15rem]" />
              WhatsApp კონსულტაცია
              <ArrowUpRight className="hidden size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:block" />
            </a>

            <a
              href={site.phoneHref}
              className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/14 px-8 py-4.5 font-medium tracking-wide text-white/90 transition-all duration-300 hover:border-white/30 hover:bg-white/[0.04]"
            >
              <Phone className="size-4" />
              {site.phoneDisplay}
            </a>
          </div>

          <p className="mt-8 inline-flex items-center gap-2 text-[0.75rem] text-white/35">
            <Clock className="size-3.5" />
            ორშაბათი – შაბათი · 10:00 – 20:00
          </p>
        </div>
      </Reveal>
    </section>
  );
}
