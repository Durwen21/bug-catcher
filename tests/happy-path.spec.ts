// The usual starting point: one trip through the shop where nothing goes wrong. `npm run prove` shows how little it catches.
import { expect, test } from "./shop.ts";

test("@happy a customer can sign in, fill a basket and place an order", async ({ shop }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.openBasket();
  await shop.fillDelivery();
  await shop.placeOrder.click();
  await expect(shop.thanks).toBeVisible();
  await expect(shop.total).toHaveText("\u20b189.00");
});

test("@happy a wrong password is refused", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("ana@example.com");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
});
