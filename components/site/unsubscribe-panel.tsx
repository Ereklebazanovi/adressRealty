"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { Locale, Localized } from "@/lib/i18n";
import { pick } from "@/lib/i18n";

/**
 * The unsubscribe confirmation.
 *
 * A button rather than an automatic action on page load, and that is the
 * whole reason this page exists instead of the footer linking straight at the
 * endpoint. Mail scanners fetch every URL in a message before a human sees
 * it; a page that acted on arrival would unsubscribe people who never
 * clicked. So the page asks, and only this button posts.
 *
 * Copy lives here rather than in `lib/dictionary.ts` because it is read on
 * exactly one screen, by people who are leaving, once.
 */

const t = (az: string, tr: string, en: string, ka: string, ru: string):
  Localized => ({ az, tr, en, ka, ru });

const copy = {
  heading: t(
    "Abunəlikdən çıxmaq",
    "Abonelikten çık",
    "Unsubscribe",
    "გამოწერის გაუქმება",
    "Отписаться от рассылки",
  ),
  body: t(
    "Bundan sonra Address Realty-dən layihələr haqqında məktub almayacaqsınız.",
    "Bundan sonra Address Realty'den projelerle ilgili e-posta almayacaksınız.",
    "You will no longer receive emails about projects from Address Realty.",
    "ამის შემდეგ Address Realty-სგან პროექტების შესახებ წერილებს აღარ მიიღებთ.",
    "После этого вы больше не будете получать письма о проектах от Address Realty.",
  ),
  /** Said before the click, because it is the reason someone might hesitate. */
  keepsDirect: t(
    "Brokerinizlə birbaşa yazışmanıza təsir etmir.",
    "Danışmanınızla doğrudan yazışmanızı etkilemez.",
    "This does not affect direct correspondence with your broker.",
    "ეს არ ეხება თქვენს ბროკერთან პირად მიმოწერას.",
    "Это не затрагивает личную переписку с вашим брокером.",
  ),
  confirm: t(
    "Təsdiq edin",
    "Onayla",
    "Confirm",
    "დადასტურება",
    "Подтвердить",
  ),
  working: t("Gözləyin…", "Bekleyin…", "Working…", "მიმდინარეობს…", "Подождите…"),
  done: t(
    "Hazırdır. Artıq belə məktublar göndərilməyəcək.",
    "Tamamdır. Artık bu tür e-postalar gönderilmeyecek.",
    "Done. You will not receive these emails again.",
    "მზადაა. მსგავს წერილებს აღარ მიიღებთ.",
    "Готово. Такие письма вам больше не придут.",
  ),
  failed: t(
    "Alınmadı. Linkin müddəti bitmiş ola bilər - bizə yazın, əl ilə silək.",
    "Başarısız oldu. Bağlantının süresi dolmuş olabilir - bize yazın, elle silelim.",
    "That did not work. The link may have expired - write to us and we will remove you by hand.",
    "ვერ მოხერხდა. ბმული შესაძლოა ვადაგასულია - მოგვწერეთ და ხელით წაგშლით.",
    "Не получилось. Возможно, ссылка устарела - напишите нам, и мы удалим вас вручную.",
  ),
} as const;

type Phase = "idle" | "working" | "done" | "failed";

export function UnsubscribePanel({
  locale,
  contactId,
  token,
}: {
  locale: Locale;
  contactId: string;
  token: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const say = (value: Localized) => pick(value, locale);

  async function confirm() {
    setPhase("working");
    try {
      const query = new URLSearchParams({ c: contactId, t: token });
      const response = await fetch(`/api/unsubscribe?${query}`, {
        method: "POST",
      });
      setPhase(response.ok ? "done" : "failed");
    } catch {
      setPhase("failed");
    }
  }

  if (phase === "done") {
    return (
      <p className="flex items-start gap-2 text-[0.95rem] leading-relaxed text-petrol">
        <Check className="mt-0.5 size-5 shrink-0 text-brand-600" />
        {say(copy.done)}
      </p>
    );
  }

  return (
    <>
      <p className="text-[0.95rem] leading-relaxed text-petrol/75">
        {say(copy.body)}
      </p>
      <p className="mt-2 text-[0.85rem] leading-relaxed text-petrol/70">
        {say(copy.keepsDirect)}
      </p>

      <button
        type="button"
        onClick={() => void confirm()}
        disabled={phase === "working"}
        className="mt-7 inline-flex h-11 items-center rounded-md bg-brand-600 px-6 text-[0.9rem] font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-55"
      >
        {phase === "working" ? say(copy.working) : say(copy.confirm)}
      </button>

      {phase === "failed" && (
        <p className="mt-4 text-[0.85rem] leading-relaxed text-danger">
          {say(copy.failed)}
        </p>
      )}
    </>
  );
}

export const unsubscribeHeading = copy.heading;
