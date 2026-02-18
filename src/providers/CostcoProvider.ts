import { BaseProvider } from "./BaseProvider";
import type { PurchaseItem } from "../types/PurchaseItem";
import { chromium, type BrowserContext } from "playwright";

export class CostcoProvider extends BaseProvider {
  private context: BrowserContext | null = null;

  /*
   * Provider responsibilities:
   * - Call login() to ensure an authenticated session (stored in a persistent Playwright user data dir)
   * - Scrape Costco purchase history
   * - Map each purchase to a normalized PurchaseItem
   * - Return PurchaseItem[]
   *
   * The caller handles Grocy import via GrocyClient.importPurchaseItem() / GrocyClient.importPurchases().
   *
   * Note: PurchaseItem.storeName should be a constant like "Costco" for all items returned by this provider.
   */
  private async getContext(): Promise<BrowserContext> {
    if (this.context) {
      return this.context;
    }

    this.context = await chromium.launchPersistentContext("./.playwright-data", {
      headless: true
    });

    return this.context;
  }

  async login(): Promise<void> {
    const context = await this.getContext();
    const page = await context.newPage();

    const accountSelector =
      '[data-testid="search-strip-member-links-desktop-account"]';

    await page.goto("https://www.costco.com", {
      waitUntil: "domcontentloaded"
    });

    try {
      await page.waitForSelector(accountSelector, { timeout: 15_000 });
      // eslint-disable-next-line no-console
      console.log("Costco session is already authenticated");
      await page.close();
      return;
    } catch {
      // Not authenticated (or page structure changed) - continue to login flow.
    }

    const username = process.env.COSTCO_USER;
    const password = process.env.COSTCO_PASS;

    if (!username || username.trim().length === 0) {
      throw new Error("Missing COSTCO_USER in environment (.env)");
    }

    if (!password || password.trim().length === 0) {
      throw new Error("Missing COSTCO_PASS in environment (.env)");
    }

    if (!page.url().startsWith("https://www.costco.com")) {
      await page.goto("https://www.costco.com", {
        waitUntil: "domcontentloaded"
      });
    }

    await page.waitForSelector(
      "#Button_search-strip-member-links-desktop-signin-desktop",
      { timeout: 15_000 }
    );
    await page.click("#Button_search-strip-member-links-desktop-signin-desktop");

    await page.waitForSelector("#signInName", { timeout: 15_000 });
    await page.waitForSelector("#password", { timeout: 15_000 });
    await page.fill("#signInName", username);
    await page.fill("#password", password);

    await page.waitForSelector("#rememberMe", { timeout: 15_000 });
    const rememberChecked = await page.isChecked("#rememberMe");
    if (!rememberChecked) {
      await page.check("#rememberMe");
    }

    await page.waitForSelector("#next", { timeout: 15_000 });
    await page.click("#next");

    try {
      await page.waitForSelector(accountSelector, { timeout: 15_000 });
      // eslint-disable-next-line no-console
      console.log("Costco login successful");
      await page.close();
      return;
    } catch {
      throw new Error(
        "Costco login failed: credentials may be incorrect or the page structure has changed"
      );
    }
  }

  async getLatestPurchases(): Promise<PurchaseItem[]> {
    await this.getContext();
    throw new Error("Not implemented");
  }
}
