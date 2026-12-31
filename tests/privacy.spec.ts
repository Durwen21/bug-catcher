import { expect, test } from "./shop.ts";

test("a customer can't open someone else's order", async ({ shop, page }) => {
  await shop.signIn();
  await page.goto("/orders/1001"); // Ben's
  await expect(page.getByRole("alert")).toHaveText("There is no such order in your account.");
  await expect(page.getByText("Mabini Street")).toBeHidden();
});

test("signing out really ends the session", async ({ shop, page, context }) => {
  await shop.signIn();
  const session = (await context.cookies()).find((c) => c.name === "session")!;
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  // Someone who copied the cookie earlier tries it now.
  await context.addCookies([session]);
  expect((await page.request.get("/api/orders")).status()).toBe(401);
});

test("a note is shown as text and never runs", async ({ shop, page }) => {
  await shop.signIn();
  await shop.add("Tape measure");
  await shop.openBasket();
  const note = `<img src="x" onerror="document.title='taken over'">`;
  await shop.fillDelivery({ note });
  await shop.placeOrder.click();
  await expect(shop.thanks).toBeVisible();
  await expect(page.getByText(note)).toBeVisible();
  await expect(page).toHaveTitle("Tornilyo Hardware");
});
