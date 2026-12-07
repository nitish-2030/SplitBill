import { describe, expect, it } from "vitest";
import {
  V1_STORAGE_KEY,
  V2_STORAGE_KEY,
  isValidV2State,
  loadPersisted,
  migrateV1ToV2,
} from "./migrate";

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    has: (k) => map.has(k),
  };
}

describe("migrateV1ToV2", () => {
  it("converts v1 names and rupees into v2 ids, paise, and exact equal splits", () => {
    const v1 = {
      groupName: "Goa Trip",
      members: ["Asha", "Bala", "Chetan"],
      expenses: [
        {
          id: "exp1",
          description: "Dinner",
          amount: 100,
          paidBy: "Asha",
          splitAmong: ["Asha", "Bala", "Chetan"],
          createdAt: 1700000000000,
        },
      ],
    };

    const v2 = migrateV1ToV2(v1);
    expect(v2.version).toBe(2);
    expect(isValidV2State(v2)).toBe(true);

    const groups = Object.values(v2.groups);
    expect(groups).toHaveLength(1);
    const group = groups[0];
    expect(group.name).toBe("Goa Trip");
    expect(group.currency).toBe("INR");
    expect(group.members).toHaveLength(3);

    const asha = group.members.find((m) => m.name === "Asha");
    const bala = group.members.find((m) => m.name === "Bala");
    const chetan = group.members.find((m) => m.name === "Chetan");
    expect(asha.id).toBeTruthy();
    expect(bala.id).toBeTruthy();
    expect(chetan.id).toBeTruthy();

    expect(group.expenses).toHaveLength(1);
    const exp = group.expenses[0];
    expect(exp.amountPaise).toBe(10000);
    expect(exp.paidById).toBe(asha.id);
    expect(exp.splitType).toBe("equal");
    expect(exp.splits).toEqual({
      [asha.id]: 3334,
      [bala.id]: 3333,
      [chetan.id]: 3333,
    });
    const splitSum = Object.values(exp.splits).reduce((s, v) => s + v, 0);
    expect(splitSum).toBe(10000);
  });

  it("returns empty v2 state when v1 members are empty", () => {
    expect(
      migrateV1ToV2({ groupName: "Empty", members: [], expenses: [] })
    ).toEqual({
      version: 2,
      groups: {},
    });
    expect(migrateV1ToV2(null)).toEqual({ version: 2, groups: {} });
  });
});

describe("loadPersisted", () => {
  it("migrates v1 when only v1 exists and preserves the v1 key", () => {
    const v1 = {
      groupName: "Flat 402",
      members: ["Asha", "Bala"],
      expenses: [
        {
          id: "e1",
          description: "Wifi",
          amount: 500,
          paidBy: "Asha",
          splitAmong: ["Asha", "Bala"],
          createdAt: 1700000000000,
        },
      ],
    };
    const storage = createMemoryStorage({
      [V1_STORAGE_KEY]: JSON.stringify(v1),
    });

    const loaded = loadPersisted(storage);
    expect(loaded.version).toBe(2);
    expect(Object.values(loaded.groups)).toHaveLength(1);
    expect(Object.values(loaded.groups)[0].name).toBe("Flat 402");
    expect(storage.has(V1_STORAGE_KEY)).toBe(true);
  });

  it("prefers v2 over v1 when both exist", () => {
    const v2 = {
      version: 2,
      groups: {
        g1: {
          id: "g1",
          name: "New V2 Group",
          currency: "INR",
          createdAt: 1000,
          members: [{ id: "m1", name: "Asha" }],
          expenses: [],
          payments: [],
        },
      },
    };
    const storage = createMemoryStorage({
      [V1_STORAGE_KEY]: JSON.stringify({
        groupName: "Old V1",
        members: ["X"],
        expenses: [],
      }),
      [V2_STORAGE_KEY]: JSON.stringify(v2),
    });

    const loaded = loadPersisted(storage);
    expect(loaded.groups.g1.name).toBe("New V2 Group");
  });

  it("returns empty v2 state on corrupted JSON", () => {
    const storage = createMemoryStorage({
      [V2_STORAGE_KEY]: "{bad json",
      [V1_STORAGE_KEY]: "{also bad",
    });
    expect(loadPersisted(storage)).toEqual({ version: 2, groups: {} });
  });
});
