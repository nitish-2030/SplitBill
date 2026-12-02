/**
 * Split integer paise deterministically across `n` participants.
 * The first `paise % n` participants receive `base + 1`, the rest receive `base`.
 */
export function splitShares(paise, n) {
  if (n <= 0) return [];
  const total = Math.round(paise);
  const base = Math.floor(total / n);
  const remainder = total % n;
  return Array.from({ length: n }, (_, i) => (i < remainder ? base + 1 : base));
}

/**
 * Compute net balance in integer paise for each member.
 * Positive = should receive, negative = owes. Sum of all balances is 0.
 */
export function computeBalances(members, expenses) {
  const balances = {};
  for (const member of members) {
    balances[member] = 0;
  }

  for (const exp of expenses) {
    const paise = Math.round((Number(exp.amount) || 0) * 100);
    if (paise <= 0) continue;

    const participants = members.filter((m) => exp.splitAmong.includes(m));
    if (participants.length === 0) continue;

    balances[exp.paidBy] = (balances[exp.paidBy] ?? 0) + paise;
    const shares = splitShares(paise, participants.length);
    participants.forEach((participant, index) => {
      balances[participant] = (balances[participant] ?? 0) - shares[index];
    });
  }

  return balances;
}

/**
 * Greedy minimum-transactions settlement from net balances.
 * Returns [{ from, to, paise }].
 */
export function computeSettlements(balances) {
  const creditors = [];
  const debtors = [];

  for (const [name, net] of Object.entries(balances)) {
    if (net > 0) {
      creditors.push({ name, paise: net });
    } else if (net < 0) {
      debtors.push({ name, paise: -net });
    }
  }

  const settlements = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.paise - a.paise);
    debtors.sort((a, b) => b.paise - a.paise);

    const creditor = creditors[0];
    const debtor = debtors[0];
    const transfer = Math.min(debtor.paise, creditor.paise);

    settlements.push({
      from: debtor.name,
      to: creditor.name,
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
  const sign = paise < 0 ? "-" : "";
  const rupees = Math.abs(paise) / 100;
  return `${sign}₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
