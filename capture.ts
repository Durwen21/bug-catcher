// Photographs the real shop twice for every bug, once working and once with the bug on, for docs/board.html.
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { chromium, type Page } from "@playwright/test";
import { BUGS, type Bug } from "./app/bugs.ts";
import { Shop } from "./tests/shop.ts";

type Scene = (shop: Shop, page: Page) => Promise<unknown>;
const basket = (product: string, then: Scene = async () => {}): Scene => async (shop, page) => {
  await shop.signIn();
  await shop.add(product);
  await shop.openBasket();
  await then(shop, page);
};
const buy = (product: string, delivery = {}): Scene => basket(product, async (shop) => {
  await shop.fillDelivery(delivery);
  await shop.placeOrder.click();
});
const offline: Scene = basket("Tape measure", async (shop, page) => {
  await shop.fillDelivery({ note: "Leave it with the guard" });
  await page.route("**/api/orders", (route) => route.abort());
  await shop.placeOrder.click();
  await page.waitForTimeout(300);
});
const toTotal: Scene = async (shop) => shop.total.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().bottom + scrollY - innerHeight + 32));

const SCENES: Record<Bug, Scene> = {
  "double-order": basket("Tape measure", async (shop, page) => { await shop.fillDelivery(); await shop.placeOrder.dblclick(); await shop.thanks.waitFor(); await page.goto("/orders"); }),
  "lost-centavo": basket("Wood screws, box of 50", async (shop, page) => { await shop.applyCode("TEN"); await page.getByText("Discount (TEN)").waitFor(); await toTotal(shop, page); }),
  "stacked-discount": basket("Cordless drill", async (shop, page) => { for (let i = 0; i < 4; i++) { await shop.applyCode("TEN"); await page.waitForTimeout(150); } await toTotal(shop, page); }),
  "oversell": basket("Cordless drill", async (shop) => { await shop.setQuantity("Cordless drill", 9); await shop.fillDelivery(); await shop.placeOrder.click(); await shop.page.waitForTimeout(400); }),
  "someone-elses-order": async (shop, page) => { await shop.signIn(); await page.goto("/orders/1001"); },
  "still-signed-in": async (shop, page) => {
    await buy("Tape measure")(shop, page);
    await shop.thanks.waitFor();
    const session = (await page.context().cookies()).find((c) => c.name === "session")!;
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("heading", { name: "Sign in" }).waitFor();
    await page.context().addCookies([session]);
    await page.goto("/orders");
  },
  "price-from-browser": async (shop, page) => { await shop.signIn(); await page.request.post("/api/cart", { data: { id: 3, quantity: 1, centavos: 100 } }); await shop.openBasket(); await toTotal(shop, page); },
  "negative-quantity": basket("Tape measure", async (shop, page) => { await shop.add("Claw hammer"); await shop.openBasket(); await shop.setQuantity("Claw hammer", -1); await page.waitForTimeout(300); await toTotal(shop, page); }),
  "sorted-as-text": async (_shop, page) => { await page.goto("/"); await page.getByLabel("Sort by").selectOption("Cheapest first"); await page.locator(".shelf").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 112)); },
  "wrong-day": buy("Tape measure", { date: "2027-03-01" }),
  "note-runs-code": buy("Tape measure", { note: `<img src="x" onerror="document.querySelector('h1').textContent='Your account is locked'">` }),
  "false-thanks": offline,
  "lost-form": offline,
  "unlabelled-field": basket("Tape measure", async (_shop, page) => page.locator("[name=name]").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 210))),
  "mouse-only": async (shop, page) => { await shop.signIn(); await page.goto("/"); await page.getByLabel("Sort by").focus(); await page.keyboard.press("Tab"); await page.locator(".shelf").evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 112)); },
  "cut-off-total": basket("Cordless drill", toTotal),
};

function start(bug: Bug | "", port: number): Promise<ChildProcess> {
  return new Promise((ready, fail) => {
    const server = spawn(process.execPath, ["app/server.ts"], { env: { ...process.env, BUG: bug, PORT: String(port) } });
    server.stdout!.once("data", () => ready(server));
    server.once("exit", () => fail(new Error(`The shop didn't start with "${bug}".`)));
  });
}

await mkdir("docs/bugs", { recursive: true });
const browser = await chromium.launch();
const healthy = await start("", 4500);
async function photograph(bug: Bug, port: number, file: string) {
  const baseURL = `http://localhost:${port}`;
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 660 }, deviceScaleFactor: 2, timezoneId: "Asia/Manila", locale: "en-PH", reducedMotion: "reduce" });
  await context.addCookies([{ name: "world", value: randomUUID(), url: baseURL }]);
  const page = await context.newPage();
  await SCENES[bug](new Shop(page), page);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `docs/bugs/${file}.jpg`, quality: 82 });
  await context.close();
}
try {
  const queue = (Object.keys(BUGS) as Bug[]).map((bug, i) => ({ bug, port: 4501 + i }));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job; (job = queue.shift()); ) {
      const { bug, port } = job;
      const server = await start(bug, port);
      try {
        await Promise.all([photograph(bug, 4500, `${bug}-working`), photograph(bug, port, `${bug}-broken`)]);
      } finally {
        server.kill();
      }
    }
  }));
  console.log("Photographed every bug. Pictures are in docs/bugs.");
} finally {
  healthy.kill();
  await browser.close();
}
