import { Trash2 } from "lucide-react";
import { formatDateGroupLabel, formatINR } from "../utils/settle";
import { getCategoryMeta } from "../utils/categories";

const SPLIT_BADGE = {
  equal: "Equal",
  exact: "Exact",
  percent: "%",
  shares: "Shares",
};

export default function ExpenseList({
  group,
  expenses,
  hasActiveFilters = false,
  onEdit,
  onDelete,
}) {
  const members = group.members;
  const nameById = new Map(members.map((m) => [m.id, m.name]));

  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {hasActiveFilters
            ? "No expenses match your search or category filter."
            : "No expenses yet. Tap + Add expense to log the first one."}
        </p>
      </div>
    );
  }

  const sorted = [...expenses].sort(
    (a, b) =>
      String(b.date ?? "").localeCompare(String(a.date ?? "")) ||
      (b.createdAt ?? 0) - (a.createdAt ?? 0)
  );

  const grouped = [];
  for (const exp of sorted) {
    const dateKey = exp.date || "Unknown";
    const lastGroup = grouped[grouped.length - 1];
    if (lastGroup && lastGroup.date === dateKey) {
      lastGroup.items.push(exp);
    } else {
      grouped.push({ date: dateKey, items: [exp] });
    }
  }

  return (
    <div className="space-y-5">
      {grouped.map((section) => (
        <section key={section.date} aria-label={formatDateGroupLabel(section.date)}>
          <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {formatDateGroupLabel(section.date)}
          </h3>
          <div className="space-y-2.5">
            {section.items.map((exp) => {
              const { Icon, label: catLabel, badgeClass } = getCategoryMeta(
                exp.category
              );
              const paidByName = nameById.get(exp.paidById) ?? "Unknown";
              const splitCount = Object.keys(exp.splits ?? {}).length;
              const isEveryone =
                members.length > 0 && splitCount === members.length;

              return (
                <div
                  key={exp.id}
                  className="flex items-stretch gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                >
                  <button
                    type="button"
                    onClick={() => onEdit(exp)}
                    aria-label={`Edit ${exp.description}`}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    <span
                      className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
                      title={catLabel}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 break-words text-sm font-semibold text-slate-900 dark:text-white">
                          {exp.description}
                        </span>
                        <span className="shrink-0 text-sm font-bold text-indigo-600 dark:text-indigo-400">
                          {formatINR(exp.amountPaise)}
                        </span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="break-words">
                          Paid by{" "}
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {paidByName}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {SPLIT_BADGE[exp.splitType] ?? exp.splitType} ·{" "}
                          {isEveryone
                            ? "Everyone"
                            : `${splitCount} ${splitCount === 1 ? "person" : "people"}`}
                        </span>
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(exp)}
                    aria-label={`Delete ${exp.description}`}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center self-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/40 dark:text-slate-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
