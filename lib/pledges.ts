import { SWAP_IDS } from "./impact";
import { citySlug } from "./validate";

export interface CityPledges {
  city: string;
  households: number;
  swaps: Record<string, number>;
}

export interface PledgeStore {
  add(city: string, swaps: string[]): Promise<CityPledges>;
  get(city: string): Promise<CityPledges>;
}

const empty = (city: string): CityPledges => ({ city, households: 0, swaps: {} });

/** In-memory store for local development and tests. */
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

/**
 * Firestore-backed store. One aggregate document per city, updated with atomic increments,
 * so reads stay O(1) and no personal data is ever written.
 */
async function firestoreStore(): Promise<PledgeStore> {
  const { getApps, initializeApp } = await import("firebase-admin/app");
  const { FieldValue, getFirestore } = await import("firebase-admin/firestore");
  if (getApps().length === 0) initializeApp();
  const cities = getFirestore().collection("cityPledges");

  const read = async (city: string): Promise<CityPledges> => {
    const snap = await cities.doc(citySlug(city)).get();
    const doc = snap.data() ?? {};
    const swaps: Record<string, number> = {};
    for (const id of SWAP_IDS) {
      const count = doc.swaps?.[id];
      if (typeof count === "number") swaps[id] = count;
    }
    return { city, households: typeof doc.households === "number" ? doc.households : 0, swaps };
  };

  return {
    async add(city, swaps) {
      const update: Record<string, unknown> = { city, households: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() };
      await cities.doc(citySlug(city)).set(
        { ...update, swaps: Object.fromEntries(swaps.map((id) => [id, FieldValue.increment(1)])) },
        { merge: true },
      );
      return read(city);
    },
    get: read,
  };
}

let store: Promise<PledgeStore> | undefined;

/** Firestore when PLEDGE_STORE=firestore (Cloud Run with a Firebase project), memory otherwise. */
export function getPledgeStore(): Promise<PledgeStore> {
  store ??=
    process.env.PLEDGE_STORE === "firestore"
      ? firestoreStore().catch((err) => {
          console.error("[pledges] Firestore unavailable, using memory store", err);
          return memoryStore();
        })
      : Promise.resolve(memoryStore());
  return store;
}
