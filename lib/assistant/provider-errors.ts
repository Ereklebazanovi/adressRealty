/**
 * Plain Georgian for the provider refusals the office can act on.
 *
 * On 2026-10-13 the first status-update test stopped on "წაკითხვა ვერ
 * დასრულდა" while the log said Anthropic's monthly spend limit was reached:
 * the account had $15 of credit, but its own limit refused every call. The
 * office could not have known to ask Erekle to raise a limit. Account limits,
 * an empty balance and a busy service each get their own line; anything else
 * stays the generic one, and nothing from the SDK body reaches the screen.
 */
export const PROVIDER_COPY = {
  limit: "AI-ის ანგარიშზე თვიური ხარჯის ზღვარი ამოიწურა. ერეკლეს მისწერეთ, რომ ზღვარი გაზარდოს; ფაილები და შეთავაზება შენახულია.",
  balance: "AI-ის ანგარიშზე ბალანსი ამოიწურა. ერეკლეს მისწერეთ, რომ ანგარიში შეავსოს; ფაილები და შეთავაზება შენახულია.",
  busy: "AI სერვისი ახლა გადატვირთულია. რამდენიმე წუთში კვლავ სცადეთ; ავტომატურად აღარ გამეორდება.",
  generic: "წაკითხვა ვერ დასრულდა. პროექტი და ხარჯი განაახლეთ; ავტომატურად აღარ გამეორდება.",
} as const;

export function providerFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  const status = (error as { status?: number } | null)?.status;
  if (/usage limits|spend limit/i.test(message)) return PROVIDER_COPY.limit;
  if (/credit balance|billing/i.test(message)) return PROVIDER_COPY.balance;
  if (status === 429 || status === 529 || /overloaded|rate.?limit/i.test(message)) return PROVIDER_COPY.busy;
  return PROVIDER_COPY.generic;
}
