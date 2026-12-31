import { expect, test } from "./shop.ts";

test("a discount is right to the centavo", async ({ shop }) => {
  await shop.signIn();
  await shop.add("Wood screws, box of 50");
  await shop.openBasket();
  await shop.applyCode("TEN");
  // 10% of 33.35 is 3.335. This price was chosen because it lands exactly on half a centavo.
  await expect(shop.total).toHaveText("\u20b130.01");
});

test("a discount code works once", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.openBasket();
  await shop.applyCode("TEN");
  await expect(shop.total).toHaveText("\u20b180.10");
  await shop.applyCode("TEN");
  await expect(page.getByRole("alert").filter({ hasText: "already applied" })).toBeVisible();
  await expect(shop.total).toHaveText("\u20b180.10");
});

test("the shop decides the price, whatever the browser sends", async ({ shop, page }) => {
  await shop.signIn();
  const res = await page.request.post("/api/cart", { data: { id: 3, quantity: 1, centavos: 100 } });
  expect((await res.json()).total).toBe(1_250_00);
});

test("a quantity below zero can't lower the bill", async ({ shop }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.add("Claw hammer");
  await shop.openBasket();
  await shop.setQuantity("Claw hammer", -1);
  await expect(shop.page.getByRole("alert").filter({ hasText: "whole number from 0 to 99" })).toBeVisible();
  await expect(shop.total).toHaveText("\u20b1438.50");
});
