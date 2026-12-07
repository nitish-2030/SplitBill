import { describe, expect, it } from "vitest";
import {
  buildSummaryText,
  buildUpiLink,
  computeBalances,
  computeSettlements,
  computeSplits,
  exportCSV,
  rupeesToPaise,
} from "./settle";
import {
  V1_STORAGE_KEY,
  V2_STORAGE_KEY,
  loadPersisted,
  migrateV1ToV2,
} from "../redux/migrate";
import splitReducer, { importState } from "../redux/splitSlice";

/**
 * Deterministic Mulberry32 PRNG for reproducible fuzzing.
 */
function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assertCleanInteger(value, context) {
  expect(Number.isNaN(value), `${context}: NaN`).toBe(false);
  expect(Number.isFinite(value), `${context}: Infinity`).toBe(true);
  expect(Object.is(value, -0), `${context}: -0`).toBe(false);
  expect(Number.isInteger(value), `${context}: non-integer ${value}`).toBe(true);
}

describe("audit fuzz suite (500 seeded cases)", () => {
  it("verifies computeSplits, computeBalances, and computeSettlements invariants", () => {
    const rng = createRng(20261207);
    const randInt = (min, max) => Math.floor(rng() * (max - min + 1)) + min;
    const awkwardAmounts = [1, 2, 3, 7, 100, 3333, 3334, 10000, 99999];
    const splitTypes = ["equal", "exact", "percent", "shares"];

    for (let trial = 0; trial < 500; trial++) {
      const memberCount = randInt(1, 8);
      const members = Array.from({ length: memberCount }, (_, i) => ({
        id: `m${i + 1}`,
        name: `Member ${i + 1}`,
      }));

      // Test all 4 splitTypes with awkward + random amounts
      for (const splitType of splitTypes) {
        const amountPaise =
          trial < awkwardAmounts.length * 4
            ? awkwardAmounts[(trial + splitTypes.indexOf(splitType)) % awkwardAmounts.length]
            : randInt(1, 500000);

        const partCount = randInt(1, memberCount);
        const shuffled = [...members].sort(() => rng() - 0.5);
        const participants = shuffled.slice(0, partCount).map((m) => m.id);

        let input = {};
        if (splitType === "exact") {
          let remaining = amountPaise;
          participants.forEach((id, idx) => {
            if (idx === participants.length - 1) {
              input[id] = remaining;
            } else {
              const part = randInt(0, remaining);
              input[id] = part;
              remaining -= part;
            }
          });
        } else if (splitType === "percent") {
          let remainingPct = 10000; // hundredths of a percent
          participants.forEach((id, idx) => {
            if (idx === participants.length - 1) {
              input[id] = remainingPct / 100;
            } else {
              const part = randInt(0, remainingPct);
              input[id] = part / 100;
              remainingPct -= part;
            }
          });
        } else if (splitType === "shares") {
          for (const id of participants) {
            input[id] = randInt(1, 10);
          }
        }

        const res = computeSplits({
          amountPaise,
          splitType,
          participants,
          input,
        });
        expect(res.ok, `trial ${trial} ${splitType}: ${res.error}`).toBe(true);

        let splitSum = 0;
        for (const [mid, share] of Object.entries(res.splits)) {
          expect(participants.includes(mid)).toBe(true);
          assertCleanInteger(share, `trial ${trial} ${splitType} split[${mid}]`);
          expect(share).toBeGreaterThanOrEqual(0);
          splitSum += share;
        }
        expect(splitSum).toBe(amountPaise);
      }

      // Generate random expenses + payments and check balances & settlements
      const expenseCount = randInt(1, 8);
      const expenses = [];
      for (let e = 0; e < expenseCount; e++) {
        const amountPaise =
          e === 0 && trial % 3 === 0
            ? awkwardAmounts[trial % awkwardAmounts.length]
            : randInt(1, 200000);
        const splitType = splitTypes[randInt(0, splitTypes.length - 1)];
        const partCount = randInt(1, memberCount);
        const participants = [...members]
          .sort(() => rng() - 0.5)
          .slice(0, partCount)
          .map((m) => m.id);
        const paidById = members[randInt(0, memberCount - 1)].id;

        let input = {};
        if (splitType === "exact") {
          let rem = amountPaise;
          participants.forEach((id, idx) => {
            input[id] = idx === participants.length - 1 ? rem : randInt(0, rem);
            rem -= input[id];
          });
        } else if (splitType === "percent") {
          let remPct = 10000;
          participants.forEach((id, idx) => {
            const p = idx === participants.length - 1 ? remPct : randInt(0, remPct);
            input[id] = p / 100;
            remPct -= p;
          });
        } else if (splitType === "shares") {
          for (const id of participants) input[id] = randInt(1, 5);
        }

        const splitRes = computeSplits({
          amountPaise,
          splitType,
          participants,
          input,
        });
        expect(splitRes.ok).toBe(true);

        expenses.push({
          id: `e${e}`,
          description: `Expense ${e}`,
          amountPaise,
          paidById,
          splitType,
          splits: splitRes.splits,
          category: "other",
          date: "2026-12-07",
          createdAt: 1000 + e,
          updatedAt: 1000 + e,
        });
      }

      // Without payments
      const groupNoPay = { id: "g", members, expenses, payments: [] };
      const balNoPay = computeBalances(groupNoPay);
      let sumNoPay = 0;
      for (const [id, net] of Object.entries(balNoPay)) {
        assertCleanInteger(net, `trial ${trial} balNoPay[${id}]`);
        sumNoPay += net;
      }
      expect(sumNoPay).toBe(0);

      const settlementsNoPay = computeSettlements(balNoPay);
      expect(settlementsNoPay.length).toBeLessThanOrEqual(
        Math.max(0, memberCount - 1)
      );
      const afterNoPay = { ...balNoPay };
      for (const s of settlementsNoPay) {
        assertCleanInteger(s.paise, `trial ${trial} settlementNoPay`);
        expect(s.paise).toBeGreaterThan(0);
        afterNoPay[s.fromId] += s.paise;
        afterNoPay[s.toId] -= s.paise;
      }
      for (const net of Object.values(afterNoPay)) {
        assertCleanInteger(net, `trial ${trial} afterNoPay`);
        expect(net).toBe(0);
      }

      // With payments (when at least 2 members)
      const payments = [];
      if (memberCount >= 2) {
        const payCount = randInt(1, 4);
        for (let p = 0; p < payCount; p++) {
          const fromIdx = randInt(0, memberCount - 1);
          let toIdx = randInt(0, memberCount - 1);
          if (toIdx === fromIdx) toIdx = (fromIdx + 1) % memberCount;
          payments.push({
            id: `p${p}`,
            fromId: members[fromIdx].id,
            toId: members[toIdx].id,
            amountPaise: randInt(1, 50000),
            date: "2026-12-07",
            createdAt: 2000 + p,
          });
        }
      }

      const groupWithPay = { id: "g", members, expenses, payments };
      const balWithPay = computeBalances(groupWithPay);
      let sumWithPay = 0;
      for (const [id, net] of Object.entries(balWithPay)) {
        assertCleanInteger(net, `trial ${trial} balWithPay[${id}]`);
        sumWithPay += net;
      }
      expect(sumWithPay).toBe(0);

      const settlementsWithPay = computeSettlements(balWithPay);
      expect(settlementsWithPay.length).toBeLessThanOrEqual(
        Math.max(0, memberCount - 1)
      );
      const afterWithPay = { ...balWithPay };
      for (const s of settlementsWithPay) {
        assertCleanInteger(s.paise, `trial ${trial} settlementWithPay`);
        expect(s.paise).toBeGreaterThan(0);
        afterWithPay[s.fromId] += s.paise;
        afterWithPay[s.toId] -= s.paise;
      }
      for (const net of Object.values(afterWithPay)) {
        assertCleanInteger(net, `trial ${trial} afterWithPay`);
        expect(net).toBe(0);
      }
    }
  });
});

describe("audit negative validation cases (C2)", () => {
  it("returns ok:false for invalid inputs across all rules", () => {
    expect(
      computeSplits({
        amountPaise: 5000,
        splitType: "exact",
        participants: ["a", "b"],
        input: { a: 2000, b: 2000 },
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: 5000,
        splitType: "percent",
        participants: ["a", "b"],
        input: { a: 40, b: 50 },
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: 5000,
        splitType: "shares",
        participants: ["a", "b"],
        input: { a: 0, b: 2 },
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: 5000,
        splitType: "shares",
        participants: ["a", "b"],
        input: { a: -1, b: 2 },
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: 5000,
        splitType: "equal",
        participants: [],
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: 0,
        splitType: "equal",
        participants: ["a", "b"],
      }).ok
    ).toBe(false);

    expect(
      computeSplits({
        amountPaise: -100,
        splitType: "equal",
        participants: ["a", "b"],
      }).ok
    ).toBe(false);
  });
});

describe("audit C3-C6 and E8 checks", () => {
  it("C3: migrates 3-member 2-expense v1 state with subset split and handles empty v1", () => {
    const day3 = {
      groupName: "Coorg Weekend",
      members: ["Asha", "Bala", "Chetan"],
      expenses: [
        {
          id: "e1",
          description: "Homestay",
          amount: 100,
          paidBy: "Asha",
          splitAmong: ["Asha", "Bala", "Chetan"],
          createdAt: 1700000000000,
        },
        {
          id: "e2",
          description: "Coffee",
          amount: 45.5,
          paidBy: "Bala",
          splitAmong: ["Bala", "Chetan"],
          createdAt: 1700000005000,
        },
      ],
    };
    const v2 = migrateV1ToV2(day3);
    const groups = Object.values(v2.groups);
    expect(groups).toHaveLength(1);
    const g = groups[0];
    expect(g.members.map((m) => m.name)).toEqual(["Asha", "Bala", "Chetan"]);
    expect(g.expenses).toHaveLength(2);
    expect(g.expenses[0].amountPaise).toBe(10000);
    expect(Object.values(g.expenses[0].splits).reduce((s, v) => s + v, 0)).toBe(10000);
    expect(g.expenses[1].amountPaise).toBe(4550);
    expect(Object.keys(g.expenses[1].splits)).toHaveLength(2);
    expect(Object.values(g.expenses[1].splits).reduce((s, v) => s + v, 0)).toBe(4550);
    expect(migrateV1ToV2({ groupName: "", members: [], expenses: [] })).toEqual({
      version: 2,
      groups: {},
    });
  });

  it("C4: loadPersisted handles corrupt v2, migrates v1-only, and preserves v1 key", () => {
    const mkStore = (init) => {
      const m = new Map(Object.entries(init));
      return {
        getItem: (k) => (m.has(k) ? m.get(k) : null),
        setItem: (k, v) => m.set(k, v),
        has: (k) => m.has(k),
      };
    };
    expect(loadPersisted(mkStore({ [V2_STORAGE_KEY]: "{bad" }))).toEqual({
      version: 2,
      groups: {},
    });
    const sV1 = mkStore({
      [V1_STORAGE_KEY]: JSON.stringify({
        groupName: "Test",
        members: ["Asha", "Bala"],
        expenses: [],
      }),
    });
    const loaded = loadPersisted(sV1);
    expect(Object.keys(loaded.groups)).toHaveLength(1);
    expect(sV1.has(V1_STORAGE_KEY)).toBe(true);
  });

  it("C5 & C6 & B3: summary, CSV escaping/sums, rupeesToPaise, and UPI link encoding", () => {
    expect(rupeesToPaise("123.45")).toBe(12345);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise("")).toBe(0);

    const g = {
      id: "g1",
      name: "Trip",
      currency: "INR",
      createdAt: 1000,
      members: [
        { id: "m1", name: "Asha" },
        { id: "m2", name: "Bala" },
        { id: "m3", name: "Chetan" },
      ],
      expenses: [
        {
          id: "e1",
          description: 'Cafe, "Special" Dinner',
          amountPaise: 10000,
          paidById: "m1",
          splitType: "equal",
          splits: { m1: 3334, m2: 3333, m3: 3333 },
          category: "food",
          date: "2026-12-07",
          createdAt: 1000,
          updatedAt: 1000,
        },
        {
          id: "e2",
          description: "Cab ride",
          amountPaise: 4500,
          paidById: "m2",
          splitType: "exact",
          splits: { m2: 1500, m3: 3000 },
          category: "travel",
          date: "2026-12-06",
          createdAt: 900,
          updatedAt: 900,
        },
      ],
      payments: [],
    };
    const summary = buildSummaryText(g);
    expect(summary).toContain("Trip — SplitBill");
    expect(summary).toContain("Total spent: ₹145.00");

    const csv = exportCSV(g);
    const lines = csv.split("\n");
    expect(lines[0]).toBe("Date,Description,Category,Paid By,Amount (INR),Asha,Bala,Chetan");
    expect(lines[1]).toBe('2026-12-07,"Cafe, ""Special"" Dinner",food,Asha,100.00,33.34,33.33,33.33');
    expect(lines[2]).toBe("2026-12-06,Cab ride,travel,Bala,45.00,0.00,15.00,30.00");

    expect(
      buildUpiLink({ upi: "diya@okicici", name: "Diya Sharma", paise: 123450 })
    ).toBe(
      "upi://pay?pa=diya%40okicici&pn=Diya%20Sharma&am=1234.50&cu=INR&tn=SplitBill"
    );
  });

  it("E8: importState rejects invalid shapes without modifying existing state", () => {
    const validState = {
      version: 2,
      groups: {
        g1: {
          id: "g1",
          name: "Existing",
          currency: "INR",
          createdAt: 1000,
          members: [{ id: "m1", name: "Asha" }],
          expenses: [],
          payments: [],
        },
      },
    };
    expect(splitReducer(validState, importState({ version: 1, groups: {} }))).toBe(validState);
    expect(splitReducer(validState, importState({ version: 2 }))).toBe(validState);
    expect(
      splitReducer(
        validState,
        importState({
          version: 2,
          groups: {
            g2: {
              id: "g2",
              name: "Bad",
              currency: "INR",
              createdAt: 1000,
              members: [],
              expenses: "not-an-array",
              payments: [],
            },
          },
        })
      )
    ).toBe(validState);
  });
});
