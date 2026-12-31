# Contributing

The best contribution is a bug that gets past the suite.

1. Add it to `app/bugs.ts` with what it would cost a shop, and put the fault next to the correct code behind `bug("your-name")`.
2. Run `npm run prove`. If it says MISSED, you've won. Add the test that catches it, or open the pull request without one.
3. Never let a test check which bug is switched on, and never add a fixed wait.
