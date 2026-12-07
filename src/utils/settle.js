export const CATEGORIES = [
  "food",
  "travel",
  "stay",
  "shopping",
  "fun",
  "bills",
  "other",
];

export const SPLIT_TYPES = ["equal", "exact", "percent", "shares"];

/**
 * Convert a rupee amount (string or number) to non-negative integer paise.
 */
export function rupeesToPaise(rupees) {
  const num = Number(rupees);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

/**
 * Format a Date or epoch ms as local "YYYY-MM-DD".
 */
export function toLocalDateISO(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return toLocalDateISO(now);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Distribute `amountPaise` across `ids` proportionally to `weights`
 * using the largest-remainder method so results always sum to `amountPaise`.
 */
function distributeByWeights(amountPaise, ids, weights, exactIntegers = false) {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const floors = exactIntegers
    ? weights.map((w) => Math.floor((amountPaise * w) / totalWeight))
    : weights.map((w) => Math.floor((amountPaise * w) / totalWeight + 1e-9));

  let sumFloors = floors.reduce((sum, v) => sum + v, 0);
  if (!exactIntegers && sumFloors > amountPaise) {
    for (let i = 0; i < weights.length; i++) {
      floors[i] = Math.floor((amountPaise * weights[i]) / totalWeight);
    }
    sumFloors = floors.reduce((sum, v) => sum + v, 0);
  }

  const remainders = weights.map((w, idx) => ({
    idx,
    rem: exactIntegers
      ? (amountPaise * w) % totalWeight
      : (amountPaise * w) / totalWeight - floors[idx],
  }));

  const left = amountPaise - sumFloors;
  remainders.sort((a, b) => b.rem - a.rem || a.idx - b.idx);
  for (let i = 0; i < left; i++) {
    floors[remainders[i].idx] += 1;
  }

  const splits = {};
  ids.forEach((id, idx) => {
    splits[id] = floors[idx];
  });
  return splits;
}

/**
 * Compute per-member paise splits for an expense.
 * Returns { ok: true, splits } or { ok: false, error }.
 */
export function computeSplits({ amountPaise, splitType, participants, input = {} }) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, error: "Amount must be greater than zero." };
  }

  if (!Array.isArray(participants) || participants.length === 0) {
    return { ok: false, error: "Select at least one participant." };
  }

  const uniqueIds = [];
  const seen = new Set();
  for (const id of participants) {
    if (typeof id === "string" && id.length > 0 && !seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }
  if (uniqueIds.length === 0) {
    return { ok: false, error: "Select at least one valid participant." };
  }

  if (splitType === "equal") {
    const weights = uniqueIds.map(() => 1);
    return {
      ok: true,
      splits: distributeByWeights(amountPaise, uniqueIds, weights, true),
    };
  }

  if (splitType === "exact") {
    const splits = {};
    let sum = 0;
    for (const id of uniqueIds) {
      const val = input[id] ?? 0;
      if (!Number.isInteger(val) || val < 0) {
        return { ok: false, error: "Exact amounts must be non-negative paise." };
      }
      splits[id] = val === 0 ? 0 : val;
      sum += val;
    }
    if (sum !== amountPaise) {
      return {
        ok: false,
        error: `Exact amounts must sum to ${formatINR(amountPaise)}.`,
      };
    }
    return { ok: true, splits };
  }

  if (splitType === "percent") {
    const weights = [];
    let sum = 0;
    for (const id of uniqueIds) {
      const pct = Number(input[id] ?? 0);
      if (!Number.isFinite(pct) || pct < 0) {
        return { ok: false, error: "Percentages must be non-negative numbers." };
      }
      weights.push(pct);
      sum += pct;
    }
    if (Math.abs(sum - 100) > 1e-6) {
      return { ok: false, error: "Percentages must sum to 100%." };
    }
    return {
      ok: true,
      splits: distributeByWeights(amountPaise, uniqueIds, weights, false),
    };
  }

  if (splitType === "shares") {
    const weights = [];
    for (const id of uniqueIds) {
      const weight = Number(input[id]);
      if (!Number.isInteger(weight) || weight <= 0) {
        return {
          ok: false,
          error: "Shares must be positive whole numbers.",
        };
      }
      weights.push(weight);
    }
    return {
      ok: true,
      splits: distributeByWeights(amountPaise, uniqueIds, weights, true),
    };
  }

  return { ok: false, error: "Unsupported split type." };
}

/**
 * Compute net balance in integer paise for each member of a v2 group.
 * Payer gets +amountPaise, each split owes -sharePaise.
 * Payments: fromId gets +amountPaise, toId gets -amountPaise.
 * Positive = should receive, negative = owes. Sum of all balances is 0.
 */
export function computeBalances(group) {
  const balances = {};
  const members = group?.members ?? [];
  for (const member of members) {
    balances[member.id] = 0;
  }

  for (const exp of group?.expenses ?? []) {
    if (!Number.isInteger(exp.amountPaise) || exp.amountPaise <= 0) continue;
    balances[exp.paidById] = (balances[exp.paidById] ?? 0) + exp.amountPaise;
    for (const [memberId, sharePaise] of Object.entries(exp.splits ?? {})) {
      balances[memberId] = (balances[memberId] ?? 0) - sharePaise;
    }
  }

  for (const payment of group?.payments ?? []) {
    if (!Number.isInteger(payment.amountPaise) || payment.amountPaise <= 0) continue;
    balances[payment.fromId] = (balances[payment.fromId] ?? 0) + payment.amountPaise;
    balances[payment.toId] = (balances[payment.toId] ?? 0) - payment.amountPaise;
  }

  return balances;
}

/**
 * Greedy minimum-transactions settlement from net balances ({ [memberId]: paise }).
 * Returns [{ fromId, toId, paise }].
 */
export function computeSettlements(balances) {
  const creditors = [];
  const debtors = [];

  for (const [id, net] of Object.entries(balances ?? {})) {
    if (net > 0) {
      creditors.push({ id, paise: net });
    } else if (net < 0) {
      debtors.push({ id, paise: -net });
    }
  }

  const settlements = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.paise - a.paise || a.id.localeCompare(b.id));
    debtors.sort((a, b) => b.paise - a.paise || a.id.localeCompare(b.id));

    const creditor = creditors[0];
    const debtor = debtors[0];
    const transfer = Math.min(debtor.paise, creditor.paise);

    settlements.push({
      fromId: debtor.id,
      toId: creditor.id,
      paise: transfer,
    });

    debtor.paise -= transfer;
    creditor.paise -= transfer;

    if (debtor.paise === 0) debtors.shift();
    if (creditor.paise === 0) creditors.shift();
  }

  return settlements;
}

/**
 * Format integer paise as Indian Rupees, e.g. "₹1,234.50".
 */
export function formatINR(paise) {
  const value = Number.isFinite(paise) ? paise : 0;
  const sign = value < 0 ? "-" : "";
  const rupees = Math.abs(value) / 100;
  return `${sign}₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format an ISO date ("YYYY-MM-DD" or timestamp string) for display.
 */
export function formatDate(isoString) {
  if (!isoString) return "";
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoString).trim());
  const date = ymdMatch
    ? new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]))
    : new Date(isoString);

  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Return "Today", "Yesterday", or formatted date for a "YYYY-MM-DD" string.
 */
export function formatDateGroupLabel(isoDate) {
  const now = new Date();
  const today = toLocalDateISO(now);
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yesterday = toLocalDateISO(yesterdayDate);

  if (isoDate === today) return "Today";
  if (isoDate === yesterday) return "Yesterday";
  return formatDate(isoDate);
}

/**
 * Build a plain-text settlement summary for copying or WhatsApp sharing.
 */
export function buildSummaryText(group) {
  if (!group) return "";
  const nameById = new Map((group.members ?? []).map((m) => [m.id, m.name]));
  const totalPaise = (group.expenses ?? []).reduce(
    (sum, exp) => sum + (exp.amountPaise || 0),
    0
  );
  const balances = computeBalances(group);
  const settlements = computeSettlements(balances);

  const lines = [
    `${group.name || "SplitBill"} — SplitBill`,
    `Total spent: ${formatINR(totalPaise)}`,
    "",
    "Settle up:",
  ];

  if (settlements.length === 0) {
    lines.push("All settled. Nobody owes anything.");
  } else {
    for (const s of settlements) {
      const fromName = nameById.get(s.fromId) ?? "Unknown";
      const toName = nameById.get(s.toId) ?? "Unknown";
      lines.push(`${fromName} pays ${toName} ${formatINR(s.paise)}`);
    }
  }

  return lines.join("\n");
}

function csvEscape(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export group expenses as CSV with date, description, category, paidBy,
 * amount, and one column per member showing their share in rupees.
 */
export function exportCSV(group) {
  if (!group) return "";
  const members = group.members ?? [];
  const nameById = new Map(members.map((m) => [m.id, m.name]));

  const headers = [
    "Date",
    "Description",
    "Category",
    "Paid By",
    "Amount (INR)",
    ...members.map((m) => m.name),
  ];

  const rows = [headers.map(csvEscape).join(",")];
  const sortedExpenses = [...(group.expenses ?? [])].sort((a, b) =>
    String(b.date ?? "").localeCompare(String(a.date ?? "")) ||
    (b.createdAt ?? 0) - (a.createdAt ?? 0)
  );

  for (const exp of sortedExpenses) {
    const row = [
      exp.date ?? "",
      exp.description ?? "",
      exp.category ?? "other",
      nameById.get(exp.paidById) ?? "Unknown",
      ((exp.amountPaise ?? 0) / 100).toFixed(2),
      ...members.map((m) => (((exp.splits?.[m.id] ?? 0) / 100).toFixed(2))),
    ];
    rows.push(row.map(csvEscape).join(","));
  }

  return rows.join("\n");
}

/**
 * Build a UPI deep link for settling a payment in INR.
 */
export function buildUpiLink({ upi, name, paise, note = "SplitBill" }) {
  const pa = encodeURIComponent(String(upi ?? "").trim());
  const pn = encodeURIComponent(String(name ?? "").trim());
  const am = ((Number(paise) || 0) / 100).toFixed(2);
  const tn = encodeURIComponent(String(note));
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}`;
}
