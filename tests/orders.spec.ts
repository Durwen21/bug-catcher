import { expect, test } from "./shop.ts";

test("a double click places one order", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.openBasket();
  await shop.fillDelivery();
  await shop.placeOrder.dblclick();
  await expect(shop.thanks).toBeVisible();
  await page.goto("/orders");
  await expect(page.getByRole("link", { name: /^Order \d+$/ })).toHaveCount(1);
});

test("the same request arriving twice makes one order", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  const data = { name: "Ana", address: "12 Rizal Street", date: "2027-03-01", key: "retry-1" };
  const [first, second] = [await page.request.post("/api/orders", { data }), await page.request.post("/api/orders", { data })];
  expect((await second.json()).id).toBe((await first.json()).id);
});

test("you can't buy more than there is", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Cordless drill");
  await shop.openBasket();
  await shop.setQuantity("Cordless drill", 3);
  await expect(shop.total).toHaveText("\u20b13,750.00");
  await shop.fillDelivery();
  await shop.placeOrder.click();
  await expect(page.getByRole("alert").filter({ hasText: "Only 2 left of Cordless drill." })).toBeVisible();
});

test("the delivery date is the day the customer chose", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.openBasket();
  await shop.fillDelivery({ date: "2027-03-01" });
  await shop.placeOrder.click();
  await expect(page.getByText(/^Arriving Monday,? 1 March 2027$/)).toBeVisible();
});

test.describe("when the shop can't be reached", () => {
  test.beforeEach(async ({ shop, page }) => {
    await shop.signIn();
    await shop.add("Tape measure");
    await shop.openBasket();
    await shop.fillDelivery({ note: "Leave it with the guard" });
    await page.route("**/api/orders", (route) => route.abort());
    await shop.placeOrder.click();
  });

  test("the customer is told the order was not placed", async ({ shop, page }) => {
    await expect(page.getByRole("alert").filter({ hasText: "Your order was not placed" })).toBeVisible();
    await expect(shop.thanks).toBeHidden();
  });

  test("what they typed is still there, and trying again works", async ({ shop, page }) => {
    await expect(page.getByRole("alert").filter({ hasText: "You can try again" })).toBeVisible();
    await expect(page.getByLabel("Note for the shop")).toHaveValue("Leave it with the guard");
    await page.unroute("**/api/orders");
    await shop.placeOrder.click();
    await expect(shop.thanks).toBeVisible();
  });
});
