import { citySlug } from "./validate";

/** Anonymous pledge totals for one city: households and counts per swap. */
export interface CityPledges {
  city: string;
  households: number;
  swaps: Record<string, number>;
}

/** Where anonymous pledge counts live. Async so a durable database can replace the memory store without touching callers. */
export interface PledgeStore {
  add(city: string, swaps: string[]): Promise<CityPledges>;
  get(city: string): Promise<CityPledges>;
}

const empty = (city: string): CityPledges => ({ city, households: 0, swaps: {} });

/**
 * In-memory store: one aggregate per city, counts only, never personal data.
 * Counts live as long as the server instance, which suits a demo; a database can implement PledgeStore for durability.
 */
export function memoryStore(): PledgeStore {
  const data = new Map<string, CityPledges>();
  return {
    async add(city, swaps) {
      const slug = citySlug(city);
      const current = data.get(slug) ?? empty(city);
      const next: CityPledges = { city, households: current.households + 1, swaps: { ...current.swaps } };
      for (const id of swaps) next.swaps[id] = (next.swaps[id] ?? 0) + 1;
      data.set(slug, next);
      return next;
    },
    async get(city) {
      return data.get(citySlug(city)) ?? empty(city);
    },
  };
}

let store: PledgeStore | undefined;

/** The shared store for this server instance. */
export function getPledgeStore(): PledgeStore {
  store ??= memoryStore();
  return store;
}
