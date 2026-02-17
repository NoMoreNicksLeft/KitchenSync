import axios, { type AxiosInstance } from "axios";
import type { PurchaseItem } from "../../types/PurchaseItem";

type GrocyProduct = {
  id: number;
  name: string;
};

type GrocyStore = {
  id: number;
  name: string;
};

type GrocyStockProduct = {
  product_id: number;
  amount: number;
  price: number;
};

export class GrocyClient {
  private readonly http: AxiosInstance;

  constructor(params: { baseUrl: string; apiKey: string }) {
    this.http = axios.create({
      baseURL: params.baseUrl.replace(/\/+$/, ""),
      headers: {
        "GROCY-API-KEY": params.apiKey,
        "Content-Type": "application/json"
      }
    });
  }

  async ensureStoreExists(storeName: string): Promise<GrocyStore> {
    throw new Error("Not implemented");
  }

  async ensureProductExists(item: PurchaseItem): Promise<GrocyProduct> {
    throw new Error("Not implemented");
  }

  async addStock(params: {
    productId: number;
    amount: number;
    price: number;
    storeId?: number;
  }): Promise<void> {
    const payload: GrocyStockProduct = {
      product_id: params.productId,
      amount: params.amount,
      price: params.price
    };

    await this.http.post("/stock/products/", payload, {
      params: {
        ...(params.storeId ? { store_id: params.storeId } : {})
      }
    });
  }

  async logPurchase(item: PurchaseItem): Promise<void> {
    throw new Error("Not implemented");
  }

  async logPurchases(items: PurchaseItem[]): Promise<void> {
    for (const item of items) {
      await this.logPurchase(item);
    }
  }
}
