import axios, {
  type AxiosInstance,
  type AxiosRequestConfig,
  type AxiosResponse
} from "axios";
import dotenv from "dotenv";
import { readFile, writeFile } from "fs/promises";
import path from "path";

type GrocyObjectCreateResponse = {
  created_object_id: number;
};

type GrocyQuantityUnit = {
  id: number;
  name: string;
  name_plural?: string;
  description?: string;
};

type GrocyLocation = {
  id: number;
  name: string;
  description?: string;
};

type GrocyProductGroup = {
  id: number;
  name: string;
  description?: string;
};

export class GrocyClient {
  private readonly http: AxiosInstance;
  private readonly initialization: Promise<void>;

  constructor() {
    dotenv.config();

    const baseUrl = process.env.GROCY_BASE_URL ?? process.env.GROCY_API_URL;
    const apiKey = process.env.GROCY_API_KEY;

    if (!baseUrl || baseUrl.trim().length === 0) {
      throw new Error(
        "Missing GROCY_BASE_URL (or GROCY_API_URL) in environment (.env). Expected the Grocy API base URL, e.g. https://your-grocy-instance.example.com/api"
      );
    }

    if (!apiKey || apiKey.trim().length === 0) {
      throw new Error(
        "Missing GROCY_API_KEY in environment (.env). Create an API key in Grocy and set it as GROCY_API_KEY"
      );
    }

    this.http = axios.create({
      baseURL: baseUrl.replace(/\/+$/, ""),
      headers: {
        "GROCY-API-KEY": apiKey,
        "Content-Type": "application/json"
      }
    });

    this.initialization = this.initialize();
  }

  private normalizeName(value: string): string {
    return value.trim().toLowerCase();
  }

  private async writeSeededReferenceData(params: {
    quantityUnits: string[];
    productGroups: string[] | null;
    locations: string[];
  }): Promise<void> {
    const filePath = path.resolve(process.cwd(), ".context/api_reference.md");
    const startMarker = "<!-- KITCHENSYNC_SEEDED_REFERENCE_DATA_START -->";
    const endMarker = "<!-- KITCHENSYNC_SEEDED_REFERENCE_DATA_END -->";

    const existing = await readFile(filePath, "utf8");
    const startIdx = existing.indexOf(startMarker);
    const endIdx = existing.indexOf(endMarker);

    if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
      throw new Error(
        `Cannot update seeded reference data in ${filePath}: missing or malformed markers ${startMarker} / ${endMarker}`
      );
    }

    const formatList = (items: string[]): string =>
      items.map((x) => `- ${x}`).join("\n");

    const productGroupsBlock = params.productGroups
      ? formatList(params.productGroups)
      : "- (Not seeded by KitchenSync because product groups already existed in this Grocy instance)";

    const replacement =
      `${startMarker}\n\n` +
      `### Quantity units\n\n` +
      `${formatList(params.quantityUnits)}\n\n` +
      `### Product groups\n\n` +
      `${productGroupsBlock}\n\n` +
      `### Locations\n\n` +
      `${formatList(params.locations)}\n\n` +
      `${endMarker}`;

    const updated =
      existing.slice(0, startIdx) + replacement + existing.slice(endIdx + endMarker.length);

    await writeFile(filePath, updated, "utf8");
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const res: AxiosResponse<T> = await this.http.get<T>(url, config);
    return res.data;
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const res: AxiosResponse<T> = await this.http.post<T>(url, data, config);
    return res.data;
  }

  async delete(url: string, config?: AxiosRequestConfig): Promise<void> {
    await this.http.delete(url, config);
  }

  async getQuantityUnitByName(name: string): Promise<number> {
    await this.initialization;

    const units = await this.get<GrocyQuantityUnit[]>("/objects/quantity_units");
    const needle = this.normalizeName(name);
    const match = units.find((u) => this.normalizeName(u.name) === needle);
    if (!match) {
      throw new Error(
        `Grocy quantity unit not found by name: '${name}'. Seed reference data or create it in Grocy, then retry.`
      );
    }

    return match.id;
  }

  async getLocationByName(name: string): Promise<number> {
    await this.initialization;

    const locations = await this.get<GrocyLocation[]>("/objects/locations");
    const needle = this.normalizeName(name);
    const match = locations.find((l) => this.normalizeName(l.name) === needle);
    if (!match) {
      throw new Error(
        `Grocy location not found by name: '${name}'. Seed reference data or create it in Grocy, then retry.`
      );
    }

    return match.id;
  }

  async validateEnvironment(): Promise<void> {
    try {
      await this.get("/system/info");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 401) {
          throw new Error(
            "Grocy authentication failed (401). Check that GROCY_API_KEY is valid for this Grocy instance."
          );
        }

        if (!status) {
          throw new Error(
            `Grocy instance is unreachable. Check GROCY_BASE_URL and network connectivity. Original error: ${err.message}`
          );
        }

        throw new Error(
          `Grocy environment validation failed (HTTP ${status}). Original error: ${err.message}`
        );
      }

      throw err;
    }
  }

  async seedReferenceData(): Promise<void> {
    // Re-entrant by design: this method only creates missing foundational reference data
    // when required and never overwrites existing entities.
    const requiredQuantityUnits = ["Piece", "Pack"];
    const requiredLocationNames = ["Receiving"];

    const unitsBefore = await this.get<GrocyQuantityUnit[]>("/objects/quantity_units");
    if (unitsBefore.length === 0) {
      await this.post<GrocyObjectCreateResponse>("/objects/quantity_units", {
        name: "Piece",
        name_plural: "Pieces"
      });
      await this.post<GrocyObjectCreateResponse>("/objects/quantity_units", {
        name: "Pack",
        name_plural: "Packs"
      });
    }

    const productGroupsBefore = await this.get<GrocyProductGroup[]>(
      "/objects/product_groups"
    );
    let seededProductGroups: string[] | null = null;
    if (productGroupsBefore.length === 0) {
      seededProductGroups = ["Produce", "Dairy", "Frozen", "Household", "Other"];
      for (const name of seededProductGroups) {
        await this.post<GrocyObjectCreateResponse>("/objects/product_groups", {
          name
        });
      }
    }

    const locationsBefore = await this.get<GrocyLocation[]>("/objects/locations");
    const receivingExists = locationsBefore.some(
      (l) => this.normalizeName(l.name) === this.normalizeName("Receiving")
    );
    if (!receivingExists) {
      await this.post<GrocyObjectCreateResponse>("/objects/locations", {
        name: "Receiving"
      });
    }

    await this.writeSeededReferenceData({
      quantityUnits: requiredQuantityUnits,
      productGroups: seededProductGroups,
      locations: requiredLocationNames
    });
  }

  async ensureStoreExists(storeDetails: {
    name: string;
    description?: string;
  }): Promise<number> {
    // Will check whether a shopping location with the given name exists, create it if not, and return its ID.
    void storeDetails;
    throw new Error("Not implemented");
  }

  async initialize(): Promise<void> {
    await this.validateEnvironment();
    await this.seedReferenceData();
  }
}
