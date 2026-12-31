# Spec: Planted bugs (V1)

## Objective
Show that a test suite is worth what it catches, not how many tests it has or how green it is.
A small shop contains 16 faults that real shops have had. Each can be switched on. The suite must notice every one.

**Success criteria**
1. With no bug switched on, every test passes, three runs in a row.
2. With any one bug switched on, at least one test fails. `npm run prove` checks all 16 and fails if one gets through.
3. Tests find things the way a person does: by label, role and text.
4. No fixed waiting, and no test depends on another.
5. The proof finishes in under two minutes on a laptop.

## Structure
`app/` the shop · `app/bugs.ts` the list of faults, in plain words · `tests/` the suite · `prove.ts` runs the suite once per bug and writes the board

## Boundaries
- Always: add a bug and the test that catches it together.
- Never: let a test look at which bug is switched on.

## Out of scope (V1)
Load testing, visual comparison, browsers other than Chromium in the proof (CI also runs the healthy shop in Firefox and WebKit).
