import { describe, expect, it } from "vitest";
import {
  buildSummaryText,
  computeBalances,
  computeSettlements,
  computeSplits,
  exportCSV,
  formatINR,
} from "./settle";

describe("computeSplits", () => {
  it("splits equal 10000 paise among 3 as 3334 + 3333 + 3333", () => {
    const res = computeSplits({
      amountPaise: 10000,
      splitType: "equal",
      participants: ["a", "b", "c"],
    });
    expect(res.ok).toBe(true);
    expect(res.splits).toEqual({ a: 3334, b: 3333, c: 3333 });
    const sum = Object.values(res.splits).reduce((s, v) => s + v, 0);
    expect(sum).toBe(10000);
  });

  it("returns error when exact amounts do not sum to amountPaise", () => {
    const res = computeSplits({
      amountPaise: 5000,
      splitType: "exact",
      participants: ["a", "b"],
      input: { a: 2000, b: 2500 },
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it("accepts exact amounts that sum to amountPaise", () => {
    const res = computeSplits({
      amountPaise: 5000,
      splitType: "exact",
      participants: ["a", "b"],
      input: { a: 1750, b: 3250 },
    });
    expect(res.ok).toBe(true);
    expect(res.splits).toEqual({ a: 1750, b: 3250 });
  });

  it("returns error when percentages do not sum to 100", () => {
    const res = computeSplits({
      amountPaise: 10000,
      splitType: "percent",
      participants: ["a", "b", "c"],
      input: { a: 33.33, b: 33.33, c: 33.33 },
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it("splits percent using largest-remainder and sums to amountPaise", () => {
    const res = computeSplits({
      amountPaise: 10001,
      splitType: "percent",
      participants: ["a", "b", "c"],
      input: { a: 33.33, b: 33.33, c: 33.34 },
    });
    expect(res.ok).toBe(true);
    const sum = Object.values(res.splits).reduce((s, v) => s + v, 0);
    expect(sum).toBe(10001);
  });

  it("splits shares 1:2 on 9000 paise into 3000 and 6000", () => {
    const res = computeSplits({
      amountPaise: 9000,
      splitType: "shares",
      participants: ["a", "b"],
      input: { a: 1, b: 2 },
    });
    expect(res.ok).toBe(true);
    expect(res.splits).toEqual({ a: 3000, b: 6000 });
  });

  it("always sums to amountPaise across tricky remainders", () => {
    for (const total of [1, 7, 100, 999, 12345]) {
      const eq = computeSplits({
        amountPaise: total,
        splitType: "equal",
        participants: ["m1", "m2", "m3", "m4", "m5", "m6", "m7"],
      });
      expect(eq.ok).toBe(true);
      expect(Object.values(eq.splits).reduce((s, v) => s + v, 0)).toBe(total);

      const sh = computeSplits({
        amountPaise: total,
        splitType: "shares",
        participants: ["m1", "m2", "m3"],
        input: { m1: 3, m2: 5, m3: 7 },
      });
      expect(sh.ok).toBe(true);
      expect(Object.values(sh.splits).reduce((s, v) => s + v, 0)).toBe(total);
    }
  });
});

describe("computeBalances and computeSettlements", () => {
  const group = {
    id: "g1",
    name: "Goa Trip",
    currency: "INR",
    createdAt: 1000,
    members: [
      { id: "m1", name: "Asha" },
      { id: "m2", name: "Bala" },
      { id: "m3", name: "Chetan" },
      { id: "m4", name: "Divya" },
    ],
    expenses: [
      {
        id: "e1",
        description: "Dinner",
        amountPaise: 10000,
        paidById: "m1",
        splitType: "equal",
        splits: { m1: 2500, m2: 2500, m3: 2500, m4: 2500 },
        category: "food",
        date: "2026-12-01",
        createdAt: 1000,
        updatedAt: 1000,
      },
      {
        id: "e2",
        description: "Cab",
        amountPaise: 3000,
        paidById: "m2",
        splitType: "shares",
        splits: { m2: 1000, m3: 2000 },
        category: "travel",
        date: "2026-12-02",
        createdAt: 2000,
        updatedAt: 2000,
      },
    ],
    payments: [
      {
        id: "p1",
        fromId: "m3",
        toId: "m1",
        amountPaise: 1500,
        date: "2026-12-03",
        createdAt: 3000,
      },
    ],
  };

  it("computes balances that always sum to 0 including payments", () => {
    const balances = computeBalances(group);
    expect(balances).toEqual({
      m1: 6000, // +10000 -2500 -1500
      m2: -500, // -2500 +3000 -1000
      m3: -3000, // -2500 -2000 +1500
      m4: -2500, // -2500
    });
    const sum = Object.values(balances).reduce((s, v) => s + v, 0);
    expect(sum).toBe(0);
  });

  it("computes greedy settlements that bring every balance to 0", () => {
    const balances = computeBalances(group);
    const settlements = computeSettlements(balances);

    const after = { ...balances };
    for (const s of settlements) {
      expect(s.paise).toBeGreaterThan(0);
      after[s.fromId] += s.paise;
      after[s.toId] -= s.paise;
    }

    for (const net of Object.values(after)) {
      expect(net).toBe(0);
    }
  });
});

describe("formatINR, buildSummaryText, exportCSV", () => {
  it("formats paise as INR", () => {
    expect(formatINR(123450)).toBe("₹1,234.50");
    expect(formatINR(-500)).toBe("-₹5.00");
  });

  it("builds readable summary text and CSV", () => {
    const group = {
      id: "g1",
      name: "Test",
      currency: "INR",
      members: [
        { id: "m1", name: "Asha" },
        { id: "m2", name: "Bala" },
      ],
      expenses: [
        {
          id: "e1",
          description: "Lunch, Cafe",
          amountPaise: 5000,
          paidById: "m1",
          splitType: "equal",
          splits: { m1: 2500, m2: 2500 },
          category: "food",
          date: "2026-12-07",
          createdAt: 1000,
          updatedAt: 1000,
        },
      ],
      payments: [],
    };
    const summary = buildSummaryText(group);
    expect(summary).toContain("Bala pays Asha ₹25.00");

    const csv = exportCSV(group);
    expect(csv).toContain("Date,Description,Category,Paid By,Amount (INR),Asha,Bala");
    expect(csv).toContain('2026-12-07,"Lunch, Cafe",food,Asha,50.00,25.00,25.00');
  });
});
