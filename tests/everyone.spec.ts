import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./shop.ts";

test("cheapest first is really cheapest first", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Sort by").selectOption("Cheapest first");
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(["Wood screws, box of 50", "Tape measure", "Work gloves", "Claw hammer", "Spirit level", "Cordless drill"]);
});

test("something can be added to the basket with only a keyboard", async ({ shop, page }) => {
  await shop.signIn();
  await page.goto("/");
  await page.getByLabel("Sort by").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Basket (1)" })).toBeVisible();
});

test("the pages have no accessibility faults a machine can find", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  for (const url of ["/", "/basket", "/orders"]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${url} ${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  }
});

test("on a phone, the total stays on the screen", async ({ shop, page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await shop.signIn();
  await shop.add("Cordless drill");
  await shop.openBasket();
  const box = (await shop.total.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(360);
});
