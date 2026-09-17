"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { motion } from "motion/react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getFirebaseAuth } from "@/lib/firebase/auth";
import { cn } from "@/lib/utils";
import { ui } from "./copy";
import { useAuth } from "./auth-provider";

/**
 * Firebase Auth error codes, in Georgian.
 *
 * Wrong email and wrong password deliberately give the *same* message.
 * Firebase now collapses both into `invalid-credential` anyway, and telling
 * a stranger which half they got right is how an address becomes known to be
 * a real account.
 */
function describe(code: string) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "ელ. ფოსტა ან პაროლი არასწორია.";
    case "auth/too-many-requests":
      return "ბევრი მცდელობა. სცადეთ რამდენიმე წუთში.";
    case "auth/user-disabled":
      return "ექაუნთი გათიშულია.";
    case "auth/network-request-failed":
      return "ქსელთან კავშირი არ არის.";
    case "auth/operation-not-allowed":
      return "Email/Password ავტორიზაცია პროექტში გამორთულია.";
    default:
      return "შესვლა ვერ მოხერხდა. სცადეთ ხელახლა.";
  }
}

export function LoginForm() {
  const router = useRouter();
  const { status } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A broker who still has a session should never see this screen — whether
  // they typed the URL or the gate sent them here a moment before the
  // persisted session finished restoring.
  useEffect(() => {
    if (status === "authed") router.replace("/admin");
  }, [status, router]);

  const disabled = busy || !isFirebaseConfigured;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (disabled) return;

    setBusy(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
      // No redirect here: the auth listener flips `status` to `authed` and the
      // effect above does it, so there is one way in and one only.
    } catch (caught) {
      const code =
        typeof caught === "object" && caught && "code" in caught
          ? String((caught as { code: unknown }).code)
          : "";
      setError(describe(code));
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <main className="grain relative isolate flex min-h-dvh items-center justify-center px-5 py-16 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm"
      >
        {/* The mark, then the wordmark set in type — the same arrangement the
            site header uses, minus the link: there is nowhere to go yet. */}
        <div className="flex flex-col items-center text-center">
          <BrandMark className="size-11 text-brand-600" />
          <p className="mt-5 font-display text-[0.95rem] font-medium tracking-[0.2em] text-petrol">
            ADDRESS
          </p>
          <p className="mt-1 text-[0.6rem] font-medium tracking-[0.42em] text-brand-600">
            REALTY
          </p>
        </div>

        <div className="mt-11 rounded-2xl border border-rule bg-surface px-6 py-8 shadow-[0_24px_50px_-34px_rgba(40,28,18,0.4)] sm:px-8">
          <h1 className="font-display text-[1.5rem] leading-tight font-medium text-petrol">
            {ui.loginTitle}
          </h1>
          <p className="mt-2.5 text-[0.82rem] leading-relaxed text-petrol/70">
            {ui.loginBody}
          </p>

          <div className="mt-7 h-px w-10 bg-brand-600" />

          <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4">
            <Field
              label={ui.email}
              icon={<Mail className="size-3.5" />}
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
              disabled={disabled}
            />

            <Field
              label={ui.password}
              icon={<Lock className="size-3.5" />}
              type={reveal ? "text" : "password"}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              disabled={disabled}
              trailing={
                <button
                  type="button"
                  onClick={() => setReveal((v) => !v)}
                  aria-label={reveal ? "პაროლის დამალვა" : "პაროლის ჩვენება"}
                  className="text-petrol/55 transition-colors hover:text-petrol/85"
                >
                  {reveal ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              }
            />

            {/* Held in the layout rather than inserted, so the card does not
                jump the moment a password is refused. */}
            <p
              role="alert"
              aria-live="polite"
              className={cn(
                "min-h-[1.05rem] text-[0.78rem] leading-tight text-brand-700 transition-opacity duration-300",
                error ? "opacity-100" : "opacity-0",
              )}
            >
              {error ?? ""}
            </p>

            <button
              type="submit"
              disabled={disabled || !email || !password}
              className="group mt-1 inline-flex items-center justify-center gap-3 rounded-xl bg-brand-600 px-6 py-3.5 text-[0.85rem] font-medium tracking-[0.03em] text-on-brand transition-colors duration-300 hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {busy ? ui.signingIn : ui.signIn}
              {!busy && (
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </main>
  );
}

function Field({
  label,
  icon,
  type,
  value,
  onChange,
  autoComplete,
  disabled,
  trailing,
}: {
  label: string;
  icon: React.ReactNode;
  type: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  disabled: boolean;
  trailing?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="eyebrow block text-[0.625rem] text-petrol/70">
        {label}
      </span>
      <span className="mt-2 flex items-center gap-2.5 rounded-xl border border-rule bg-ivory px-3.5 py-3 transition-colors duration-300 focus-within:border-brand-600/45">
        <span className="shrink-0 text-brand-600">{icon}</span>
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          disabled={disabled}
          required
          // Transparent rather than a surface colour: the wrapper owns the
          // field's ground, so the focus state can sit on its border.
          className="min-w-0 flex-1 bg-transparent text-[0.88rem] text-petrol outline-none placeholder:text-petrol/40"
        />
        {trailing}
      </span>
    </label>
  );
}
