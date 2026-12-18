import "server-only";

/**
 * The secret that seals the assistant's spending, file and picture records
 * and the package reader's one-use approvals.
 *
 * It used to be the Anthropic API key itself. When that key was replaced on
 * 2026-11-02 (the old one was expiring), every record sealed before the
 * change stopped verifying, and a single such ledger took the whole
 * conversation list down: the assistant page opened on "საუბრები ვერ
 * გაიხსნა". An API key is something an owner rotates, revokes or hands
 * over; a seal has to outlive it.
 *
 * ASSISTANT_SIGNING_SECRET is read first. Without it the API key still
 * signs, so a deployment that never sets it behaves exactly as before.
 * Before replacing the API key, put its current value into
 * ASSISTANT_SIGNING_SECRET: records written until then keep verifying.
 */
export function signingKey(): string {
  const value = process.env.ASSISTANT_SIGNING_SECRET || process.env.ANTHROPIC_API_KEY;
  if (!value) throw new Error("წაკითხვის სერვისი ჯერ მზად არ არის.");
  return value;
}
