import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";

/** The things a customer does, in a customer's words. */
export class Shop {
  readonly page: Page;
  constructor(page: Page) { this.page = page; }

  async signIn(email = "ana@example.com", password = "hammer-time") {
    await this.page.goto("/login");
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign in" }).click();
    await expect(this.page.getByRole("button", { name: "Sign out" })).toBeVisible();
  }
  async add(product: string) {
    await this.page.goto("/");
    // Found by its card, not its role: whether a keyboard can reach it is another test's job.
    await this.page.getByRole("listitem").filter({ hasText: product }).getByText("Add to basket").click();
    await expect(this.page.getByRole("status")).toHaveText(`${product} added to your basket.`);
  }
  async openBasket() {
    await this.page.goto("/basket");
    await expect(this.page.getByRole("heading", { name: "Your basket" })).toBeVisible();
  }
  async setQuantity(product: string, quantity: number) {
    const field = this.page.getByLabel(`Quantity of ${product}`);
    await field.fill(String(quantity));
    await field.press("Tab");
  }
  async applyCode(code: string) {
    await this.page.getByLabel("Discount code").fill(code);
    await this.page.getByRole("button", { name: "Apply code" }).click();
  }
  async fillDelivery({ name = "Ana Cruz", address = "12 Rizal Street, Iloilo City", date = "2027-03-01", note = "" } = {}) {
    await this.page.locator("[name=name]").fill(name);
    await this.page.getByLabel("Delivery address").fill(address);
    await this.page.getByLabel("Delivery date").fill(date);
    await this.page.getByLabel("Note for the shop").fill(note);
  }
  get placeOrder() { return this.page.getByRole("button", { name: "Place order" }); }
  get total() { return this.page.getByTestId("total"); }
  get thanks() { return this.page.getByRole("heading", { name: "Thank you for your order" }); }
}

export const test = base.extend<{ shop: Shop }>({
  // Every test gets its own copy of the shop: its own stock, orders and accounts.
  context: async ({ context, baseURL }, use) => {
    await context.addCookies([{ name: "world", value: randomUUID(), url: baseURL! }]);
    await use(context);
  },
  shop: async ({ page }, use) => { await use(new Shop(page)); },
});
export { expect };
