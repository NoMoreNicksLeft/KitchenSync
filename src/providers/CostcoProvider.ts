import { BaseProvider } from "./BaseProvider";
import type { PurchaseItem } from "../types/PurchaseItem";

export class CostcoProvider extends BaseProvider {
  async login(): Promise<void> {
    throw new Error("Not implemented");
  }

  async getLatestPurchases(): Promise<PurchaseItem[]> {
    throw new Error("Not implemented");
  }
}
