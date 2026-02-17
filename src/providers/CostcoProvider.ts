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
    await this.getContext();
    throw new Error("Not implemented");
  }

  async getLatestPurchases(): Promise<PurchaseItem[]> {
    await this.getContext();
    throw new Error("Not implemented");
  }
}
