import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { X } from "lucide-react";
import { addExpense, updateExpense } from "../redux/splitSlice";
import {
  CATEGORIES,
  SPLIT_TYPES,
  computeSplits,
  formatINR,
  toLocalDateISO,
} from "../utils/settle";
import { getCategoryMeta } from "../utils/categories";

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function buildInitialExact(members, expense) {
  const map = {};
  for (const m of members) {
    const paise = expense?.splits?.[m.id];
    map[m.id] = paise !== undefined ? (paise / 100).toFixed(2) : "";
  }
  return map;
}

function buildInitialPercent(members, expense) {
  const map = {};
  if (!expense || !expense.amountPaise) {
    const activeCount = members.length || 1;
    const each = (100 / activeCount).toFixed(2);
    members.forEach((m, idx) => {
      if (idx === members.length - 1) {
        const prevSum = Number(each) * (members.length - 1);
        map[m.id] = String(Math.round((100 - prevSum) * 100) / 100);
      } else {
        map[m.id] = each;
      }
    });
    return map;
  }

  let running = 0;
  const includedIds = members
    .map((m) => m.id)
    .filter((id) => (expense.splits?.[id] ?? 0) > 0);
  for (const m of members) {
    const share = expense.splits?.[m.id] ?? 0;
    if (share <= 0) {
      map[m.id] = "0";
      continue;
    }
    if (m.id === includedIds[includedIds.length - 1]) {
      map[m.id] = String(Math.round((100 - running) * 100) / 100);
    } else {
      const pct = Math.round((share / expense.amountPaise) * 10000) / 100;
      running += pct;
      map[m.id] = String(pct);
    }
  }
  return map;
}

function buildInitialShares(members, expense) {
  const map = {};
  if (!expense) {
    for (const m of members) map[m.id] = "1";
    return map;
  }
  const nonZero = members
    .map((m) => expense.splits?.[m.id] ?? 0)
    .filter((v) => v > 0);
  const divisor =
    nonZero.length > 0 ? nonZero.reduce((acc, v) => gcd(acc, v), nonZero[0]) : 1;
  for (const m of members) {
    const share = expense.splits?.[m.id] ?? 0;
    map[m.id] = share > 0 ? String(Math.max(1, Math.round(share / divisor))) : "0";
  }
  return map;
}

const SPLIT_LABELS = {
  equal: "Equal",
  exact: "Exact",
  percent: "Percent",
  shares: "Shares",
};

export default function ExpenseForm({ group, expense = null, onClose }) {
  const dispatch = useDispatch();
  const members = group.members;
  const isEdit = Boolean(expense);

  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(
    expense ? (expense.amountPaise / 100).toFixed(2) : ""
  );
  const [date, setDate] = useState(expense?.date ?? toLocalDateISO());
  const [category, setCategory] = useState(expense?.category ?? "food");
  const [paidById, setPaidById] = useState(
    expense?.paidById ?? members[0]?.id ?? ""
  );
  const [splitType, setSplitType] = useState(expense?.splitType ?? "equal");

  const [equalIds, setEqualIds] = useState(() =>
    expense
      ? members
          .map((m) => m.id)
          .filter((id) =>
            Object.prototype.hasOwnProperty.call(expense.splits ?? {}, id)
          )
      : members.map((m) => m.id)
  );
  const [exactInputs, setExactInputs] = useState(() =>
    buildInitialExact(members, expense)
  );
  const [percentInputs, setPercentInputs] = useState(() =>
    buildInitialPercent(members, expense)
  );
  const [shareInputs, setShareInputs] = useState(() =>
    buildInitialShares(members, expense)
  );

  const descRef = useRef(null);

  useEffect(() => {
    descRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsedRupees = parseFloat(amount);
  const amountPaise =
    Number.isFinite(parsedRupees) && parsedRupees > 0
      ? Math.round(parsedRupees * 100)
      : 0;

  const { participants, splitInput, exactSumPaise, percentSum } = useMemo(() => {
    if (splitType === "equal") {
      return {
        participants: equalIds,
        splitInput: {},
        exactSumPaise: 0,
        percentSum: 0,
      };
    }

    if (splitType === "exact") {
      const input = {};
      const active = [];
      let sum = 0;
      for (const m of members) {
        const val = parseFloat(exactInputs[m.id]);
        const paise = Number.isFinite(val) && val > 0 ? Math.round(val * 100) : 0;
        if (paise > 0) {
          active.push(m.id);
          input[m.id] = paise;
          sum += paise;
        }
      }
      return {
        participants: active,
        splitInput: input,
        exactSumPaise: sum,
        percentSum: 0,
      };
    }

    if (splitType === "percent") {
      const input = {};
      const active = [];
      let sum = 0;
      for (const m of members) {
        const val = parseFloat(percentInputs[m.id]);
        const pct = Number.isFinite(val) && val > 0 ? val : 0;
        if (pct > 0) {
          active.push(m.id);
          input[m.id] = pct;
          sum += pct;
        }
      }
      return {
        participants: active,
        splitInput: input,
        exactSumPaise: 0,
        percentSum: sum,
      };
    }

    // shares
    const input = {};
    const active = [];
    for (const m of members) {
      const w = parseInt(shareInputs[m.id], 10);
      if (Number.isInteger(w) && w > 0) {
        active.push(m.id);
        input[m.id] = w;
      }
    }
    return {
      participants: active,
      splitInput: input,
      exactSumPaise: 0,
      percentSum: 0,
    };
  }, [splitType, equalIds, exactInputs, percentInputs, shareInputs, members]);

  const splitResult = useMemo(
    () =>
      computeSplits({
        amountPaise,
        splitType,
        participants,
        input: splitInput,
      }),
    [amountPaise, splitType, participants, splitInput]
  );

  const previewByMember = useMemo(() => {
    if (splitResult.ok) return splitResult.splits;
    if (amountPaise <= 0) return {};
    if (splitType === "percent") {
      const map = {};
      for (const m of members) {
        const pct = parseFloat(percentInputs[m.id]);
        if (Number.isFinite(pct) && pct > 0) {
          map[m.id] = Math.round((amountPaise * pct) / 100);
        }
      }
      return map;
    }
    if (splitType === "exact") {
      return splitInput;
    }
    return {};
  }, [splitResult, amountPaise, splitType, members, percentInputs, splitInput]);

  const descError = description.length > 0 && !description.trim();
  const amountError = amount !== "" && amountPaise <= 0;
  const canSubmit =
    Boolean(description.trim()) &&
    amountPaise > 0 &&
    Boolean(paidById) &&
    Boolean(date) &&
    splitResult.ok;

  const allEqualSelected =
    members.length > 0 && members.every((m) => equalIds.includes(m.id));

  const toggleEqualMember = (id) => {
    setEqualIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllEqual = () => {
    setEqualIds(allEqualSelected ? [] : members.map((m) => m.id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;

    const payload = {
      groupId: group.id,
      description: description.trim(),
      amountPaise,
      paidById,
      splitType,
      splits: splitResult.splits,
      category,
      date,
    };

    if (isEdit) {
      dispatch(updateExpense({ ...payload, expenseId: expense.id }));
    } else {
      dispatch(addExpense(payload));
    }
    onClose();
  };

  const remainingExactPaise = amountPaise - exactSumPaise;
  const remainingPercent = Math.round((100 - percentSum) * 100) / 100;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/60 backdrop-blur-[1px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="expense-form-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            {isEdit ? "Edit Expense" : "Add Expense"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense form"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="exp-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <input
              ref={descRef}
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Dinner, Cab, Groceries"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
            />
            {descError && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                Description cannot be empty.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exp-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Amount (₹)
              </label>
              <input
                id="exp-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
              />
              {amountError && (
                <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  Enter an amount &gt; 0.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="exp-date"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="exp-category"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryMeta(cat).label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="exp-paidby"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Paid by
              </label>
              <select
                id="exp-paidby"
                value={paidById}
                onChange={(e) => setPaidById(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Split type segmented control */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Split method
            </span>
            <div
              role="radiogroup"
              aria-label="Split method"
              className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            >
              {SPLIT_TYPES.map((type) => {
                const active = splitType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSplitType(type)}
                    className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      active
                        ? "bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    {SPLIT_LABELS[type]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Per-member split inputs & live share preview */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Split details
              </span>
              {splitType === "equal" && (
                <button
                  type="button"
                  onClick={toggleAllEqual}
                  className="min-h-[44px] rounded-lg px-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  {allEqualSelected ? "Clear all" : "Select all"}
                </button>
              )}
              {splitType === "exact" && amountPaise > 0 && (
                <span
                  className={`text-xs font-semibold ${
                    remainingExactPaise === 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {remainingExactPaise === 0
                    ? "Exact match"
                    : remainingExactPaise > 0
                      ? `Remaining: ${formatINR(remainingExactPaise)}`
                      : `Over by ${formatINR(-remainingExactPaise)}`}
                </span>
              )}
              {splitType === "percent" && (
                <span
                  className={`text-xs font-semibold ${
                    Math.abs(remainingPercent) < 0.001
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {Math.abs(remainingPercent) < 0.001
                    ? "100% matched"
                    : remainingPercent > 0
                      ? `Remaining: ${remainingPercent}%`
                      : `Over by ${Math.abs(remainingPercent)}%`}
                </span>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              {members.map((m) => {
                const sharePaise = previewByMember[m.id] ?? 0;

                if (splitType === "equal") {
                  const checked = equalIds.includes(m.id);
                  return (
                    <label
                      key={m.id}
                      className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition hover:bg-white dark:hover:bg-slate-800"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEqualMember(m.id)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="min-w-0 break-words text-sm font-medium text-slate-800 dark:text-slate-200">
                          {m.name}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {checked && amountPaise > 0 ? formatINR(sharePaise) : "₹0.00"}
                      </span>
                    </label>
                  );
                }

                if (splitType === "exact") {
                  const inputId = `exact-${m.id}`;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <label
                        htmlFor={inputId}
                        className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        {m.name}
                      </label>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs text-slate-400">₹</span>
                        <input
                          id={inputId}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={exactInputs[m.id] ?? ""}
                          onChange={(e) =>
                            setExactInputs((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          className="min-h-[44px] w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  );
                }

                if (splitType === "percent") {
                  const inputId = `pct-${m.id}`;
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor={inputId}
                          className="block break-words text-sm font-medium text-slate-800 dark:text-slate-200"
                        >
                          {m.name}
                        </label>
                        {amountPaise > 0 && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {formatINR(sharePaise)}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <input
                          id={inputId}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="100"
                          step="0.01"
                          value={percentInputs[m.id] ?? ""}
                          onChange={(e) =>
                            setPercentInputs((prev) => ({
                              ...prev,
                              [m.id]: e.target.value,
                            }))
                          }
                          placeholder="0"
                          className="min-h-[44px] w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          %
                        </span>
                      </div>
                    </div>
                  );
                }

                // shares
                const inputId = `share-${m.id}`;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={inputId}
                        className="block break-words text-sm font-medium text-slate-800 dark:text-slate-200"
                      >
                        {m.name}
                      </label>
                      {amountPaise > 0 && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {formatINR(sharePaise)}
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <input
                        id={inputId}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        step="1"
                        value={shareInputs[m.id] ?? "0"}
                        onChange={(e) =>
                          setShareInputs((prev) => ({
                            ...prev,
                            [m.id]: e.target.value,
                          }))
                        }
                        className="min-h-[44px] w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {Number(shareInputs[m.id]) === 1 ? "share" : "shares"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {amountPaise > 0 && !splitResult.ok && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {splitResult.error}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
          >
            {isEdit ? "Save changes" : "Add expense"}
          </button>
        </form>
      </div>
    </div>
  );
}
