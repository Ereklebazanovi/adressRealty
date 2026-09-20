"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { BrandMark } from "@/components/ui/brand-mark";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getFirebaseAuth } from "@/lib/firebase/auth";
import { cn } from "@/lib/utils";
import { Field } from "./field";
import { Button } from "./ui";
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

/**
 * The one screen in the panel that is allowed to be a little ceremonial.
 *
 * Everything behind it is a work surface and is built for density; this is
 * the front door, it holds two fields, and it is where a broker confirms
 * they are in the right place. So the mark gets its space here and nowhere
 * else in /admin.
 */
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
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="size-9 text-brand-600" />
          <p className="mt-3 text-[0.85rem] font-semibold tracking-[0.18em] text-petrol">
            ADDRESS
          </p>
          <p className="mt-1 text-[0.58rem] font-medium tracking-[0.36em] text-brand-600">
            REALTY
          </p>
        </div>

        <div className="mt-6 rounded-lg border border-rule bg-surface p-5">
          <h1 className="text-[1rem] leading-tight font-semibold tracking-tight text-petrol">
            {ui.loginTitle}
          </h1>
          <p className="mt-1 text-[0.78rem] leading-relaxed text-petrol/60">
            {ui.loginBody}
          </p>

          <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3">
            <Field
              label={ui.email}
              icon={<Mail className="size-3.5" />}
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="username"
              inputMode="email"
              disabled={disabled}
              required
            />

            <Field
              label={ui.password}
              icon={<Lock className="size-3.5" />}
              type={reveal ? "text" : "password"}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              disabled={disabled}
              required
              trailing={
                <button
                  type="button"
                  onClick={() => setReveal((v) => !v)}
                  aria-label={reveal ? "პაროლის დამალვა" : "პაროლის ჩვენება"}
                  className="shrink-0 text-petrol/45 transition-colors hover:text-petrol/80"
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
                "min-h-4 text-[0.76rem] leading-tight text-danger transition-opacity",
                error ? "opacity-100" : "opacity-0",
              )}
            >
              {error ?? ""}
            </p>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={disabled || !email || !password}
              busy={busy}
            >
              {busy ? ui.signingIn : ui.signIn}
              {!busy && <ArrowRight className="size-4" />}
            </Button>
          </form>
        </div>
      </div>
    </main>
  );
}
