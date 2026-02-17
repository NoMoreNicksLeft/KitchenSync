import type { PurchaseItem } from "../types/PurchaseItem";

export abstract class BaseProvider {
  abstract login(): Promise<void>;

  abstract getLatestPurchases(): Promise<PurchaseItem[]>;
}
