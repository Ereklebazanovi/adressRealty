"use client";

import type { ProjectMotion } from "@/lib/data";
import { locales, localeMeta, pick, sourceLocale } from "@/lib/i18n";
import { Field } from "./field";
import { Button } from "./ui";

/* The office can name, preview and remove prepared films. Asking a broker
 * for an upload would promise editing and compression this panel cannot do. */
export function MotionField({ motion, vip, onChange, disabled }: {
  motion: ProjectMotion | null;
  vip: boolean;
  onChange: (motion: ProjectMotion | null) => void;
  disabled?: boolean;
}) {
  const update = (next: ProjectMotion) => onChange(next.loop || next.films.length ? next : null);
  return <div className="grid gap-4 border-t border-rule pt-4">
    <h3 className="font-medium text-petrol">პროექტის ვიდეოები</h3>
    <p className="text-sm text-petrol/70">ახალი ვიდეოს დასამატებლად მიმართეთ საიტის სპეციალისტს: ის მოამზადებს მოკლე მოძრავ ხედს და ფილმებს ტელეფონისა და დიდი ეკრანისთვის. აქ შეგიძლიათ ნახოთ ვიდეოები, შეცვალოთ ფილმების სახელები და წაშალოთ ისინი.</p>
    {vip ? <p className="text-sm text-petrol/80">VIP პროექტებისთვის ეს ვიდეოები არ გამოიყენება, რადგან მათი ნახვა ყველას შეუძლია.</p> : <>
      {!motion && <p className="text-sm text-petrol/70">ვიდეოები ჯერ არ არის დამატებული.</p>}
      {motion?.loop && <div className="grid gap-2">
        <p className="text-sm text-petrol">მოკლე მოძრავი ხედი</p>
        <video controls muted playsInline preload="none" poster={motion.loop.poster} src={motion.loop.srcSmall} className="aspect-video w-full max-w-md rounded-lg" />
        <Button disabled={disabled} onClick={() => update({ ...motion, loop: null })}>მოძრავი ხედის წაშლა</Button>
      </div>}
      {motion?.films.map((film, index) => <div key={film.src} className="grid gap-3 border-t border-rule pt-4">
        <video controls playsInline preload="none" poster={film.poster} src={film.srcSmall} aria-label={pick(film.title, sourceLocale)} className="aspect-video w-full max-w-md rounded-lg" />
        <div className="grid gap-3 sm:grid-cols-2">
          {locales.map((locale) => <Field key={locale} label={`ფილმის სახელი (${localeMeta[locale].label})`} value={pick(film.title, locale)} disabled={disabled}
            onChange={(value) => update({ ...motion, films: motion.films.map((item, position) => position === index ? { ...item, title: { ...item.title, [locale]: value } } : item) })} />)}
        </div>
        <Button disabled={disabled} onClick={() => update({ ...motion, films: motion.films.filter((_, position) => position !== index) })}>ფილმის წაშლა</Button>
      </div>)}
    </>}
  </div>;
}
