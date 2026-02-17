/*
 * DANGER: Developer tool only.
 *
 * This module must never be imported by application/runtime code.
 * It is intended to be executed manually to reset a Grocy instance during development.
 */

import "dotenv/config";
import { createInterface } from "readline";
import { GrocyClient } from "../services/grocy/GrocyClient";

export class ProductionSafetyError extends Error {
  override name = "ProductionSafetyError";

  constructor(message: string) {
    super(message);
  }
}

type GrocyStockLogEntry = {
  id: number;
  product_id?: number;
  transaction_id?: string;
};

type GrocyProduct = {
  id: number;
  name: string;
};

type GrocyShoppingLocation = {
  id: number;
  name: string;
};

async function promptConfirm(): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });

  const answer: string = await new Promise((resolve) => {
    rl.question(
      "Type CONFIRM to wipe Grocy transactional data (anything else will abort): ",
      (input) => resolve(input)
    );
  });

  rl.close();
  return answer.trim() === "CONFIRM";
}

async function deleteAll<T extends { id: number }>(params: {
  client: GrocyClient;
  entity: string;
  displayName: (item: T) => string;
}): Promise<void> {
  const items = await params.client.get<T[]>(`/objects/${params.entity}`);

  for (const item of items) {
    try {
      await params.client.delete(`/objects/${params.entity}/${item.id}`);
    } catch (err: unknown) {
      // eslint-disable-next-line no-console
      console.error(
        `Failed to delete ${params.entity} id=${item.id} name='${params.displayName(
          item
        )}':`,
        err
      );
    }
  }
}

export async function dangerouslyResetTransactionalData(): Promise<void> {
  if (process.env.ALLOW_RESET !== "true") {
    throw new ProductionSafetyError(
      "Refusing to reset Grocy data: set ALLOW_RESET=true in your environment (.env) to enable this developer-only operation."
    );
  }

  const confirmed = await promptConfirm();
  if (!confirmed) {
    // eslint-disable-next-line no-console
    console.log("Aborted: confirmation not received. No changes were made.");
    process.exit(0);
  }

  const client = new GrocyClient();

  // Delete in required order:
  // 1) Stock log entries
  await deleteAll<GrocyStockLogEntry>({
    client,
    entity: "stock_log",
    displayName: (x) =>
      x.transaction_id
        ? `transaction_id=${x.transaction_id}`
        : x.product_id
          ? `product_id=${x.product_id}`
          : "(no name)"
  });

  // 2) Products
  await deleteAll<GrocyProduct>({
    client,
    entity: "products",
    displayName: (x) => x.name
  });

  // 3) Shopping locations (stores)
  await deleteAll<GrocyShoppingLocation>({
    client,
    entity: "shopping_locations",
    displayName: (x) => x.name
  });

  // Restore seeded reference data immediately (and validate connectivity/API key).
  await client.initialize();
}
