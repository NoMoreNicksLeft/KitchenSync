import "dotenv/config";
import { CostcoProvider } from "../providers/CostcoProvider";
import { GrocyClient } from "../services/grocy/GrocyClient";

async function main(): Promise<void> {
  const baseUrl = process.env.GROCY_API_URL;
  const apiKey = process.env.GROCY_API_KEY;

  if (!baseUrl || !apiKey) {
    throw new Error("Missing GROCY_API_URL or GROCY_API_KEY");
  }

  const provider = new CostcoProvider();
  const grocy = new GrocyClient({ baseUrl, apiKey });

  await provider.login();
  const purchases = await provider.getLatestPurchases();

  await grocy.logPurchases(purchases);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
