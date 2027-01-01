# Bug Catcher

A small shop with 16 real-world faults you can switch on, and a test suite that has to catch every one.

**Two ordinary happy-path tests ("a customer can place an order", "a wrong password is refused") caught none of them. The full suite caught all 16.**

![Two phone screens of the same basket. In one, a discount code works once and the total is ₱1,125.00. In the other it works four times and the total is ₱820.12](docs/cover.jpg)

The same shop twice, with one bug switched on in the second. [See all 16 side by side](docs/board.png), or open `docs/board.html` for the full page.

## Why

"All tests pass" only tells you the tests passed. It doesn't tell you they would notice if something broke. So this project breaks things on purpose, one at a time, and checks.

The faults are the ones that cost shops money or trust: paying twice on a double click, a discount code that works forever, seeing a neighbour's address by changing a number, a "thank you" page for an order that failed. The full list, in plain words, is in [`app/bugs.ts`](app/bugs.ts).

## Try it

```bash
npm install
npx playwright install chromium
npm test             # the healthy shop: 19 tests
npm run prove        # all 16 bugs, one at a time, in under two minutes
npm run capture      # photographs the shop working and broken, for docs/board.html
```

See a bug for yourself, then watch a test catch it:

```bash
BUG=double-order npm start                          # http://localhost:4330, then double-click "Place order"
BUG=double-order npm test
```

In PowerShell: `$env:BUG='double-order'; npm start` (and `$env:BUG=''` afterwards).

`npm run prove` fails if any bug gets through, so it guards the tests the way the tests guard the shop. It also refuses to run if the healthy shop fails, because then a "caught" bug would mean nothing.

## What the tests do differently

| Fault | A usual test | This one |
|---|---|---|
| Missing centavo | Tries 10% off ₱89.00 | Tries ₱33.35, where 10% lands on exactly half a centavo |
| Double order | Clicks once | Double-clicks, and also sends the same request twice |
| Signed out, still in | Checks for the sign-in page | Puts the old cookie back and tries again |
| Name your own price | Uses the page | Sends its own price straight to the shop |
| Wrong day | Runs in the server's time zone | Runs in Manila, where midnight is still yesterday in London |
| False thanks | Never loses the connection | Cuts it at the moment of ordering |

They find things as a person does, by label and text, and there isn't one fixed wait in the suite. Each test gets its own copy of the shop, so they run side by side.

## Use the idea on your own project

You don't need this shop. Pick your most expensive possible mistake, break it on purpose in a branch, and run your tests. If they stay green, you've found the next test to write.

## Limits

- Catching these 16 doesn't mean a suite would catch a 17th. I planted the bugs and wrote the tests, so it's a fair demonstration and not a blind trial. **If you can add a bug that gets through, please open a pull request.**
- Checks for accessibility are automatic ones plus a keyboard test. They don't replace trying it with a screen reader.
- The shop is a test target. Don't sell anything with it.

Built with: <a href="https://claude.com/claude-code"><img src="docs/logos/claude.png" height="24" align="middle" alt="Claude Code" title="Claude Code"></a><br>
Tested with: <a href="https://playwright.dev"><img src="docs/logos/playwright.png" height="24" align="middle" alt="Playwright" title="Playwright"></a>

MIT licence.
