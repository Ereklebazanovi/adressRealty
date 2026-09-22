# <one line: what we are doing>

Copy this file, rename it `YYYY-MM-DD-slug.md`, fill it in, then hand it over:

    read docs/specs/2026-09-22-lead-form.md and implement it

Written by whichever agent planned the work, executed by whichever agent has
budget. It exists so the plan survives one of them running out of it.

Delete any heading below that has nothing to say. An empty section is noise;
a missing one is fine.

## Goal

One sentence, from the visitor's or the broker's side. What is different
after this is done. Not the implementation.

## Files

Where the work lands, and what changes in each. If you do not know yet, say
so - "probably somewhere in `components/site/`" is more honest than a guess
stated as fact, and it tells the executor to look before editing.

- `lib/x.ts` - what changes
- `components/site/y.tsx` - what changes

## Done when

Checkable conditions, not a feeling. The last two are almost always these:

- [ ] <the actual behaviour, stated so it can be verified by looking>
- [ ] `npm run build` is clean
- [ ] `npm run lint` is clean

## Do not touch

Files and decisions that are out of scope for this task, with the reason.
This is the section that prevents an agent from "helpfully" rewriting
something next door.

- `firestore.rules` - needs a manual publish, handled separately
- the `fallbackChain` in `lib/i18n.ts` - deliberate, see its header comment

## Open questions

Anything genuinely undecided. The executor should ask rather than pick, and
this is where it says so. Leave empty when there are none.

## Notes

Context that is not in the code and not in AGENTS.md: why this is being
built, what was tried before, what the client actually said. The executor is
starting cold and has none of the conversation this came out of.

## Latitude

How much room the executor has.

Default is: the shape above is the requirement, everything else is theirs -
naming, structure, how it is broken up, and the visual treatment of anything
new. If part of this is genuinely fixed, say which part and why. If you want
options rather than one answer, say that too.
