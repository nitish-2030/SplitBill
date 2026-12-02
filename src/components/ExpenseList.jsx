import { useDispatch, useSelector } from "react-redux";
import { Trash2 } from "lucide-react";
import { deleteExpense, selectExpenses } from "../redux/splitSlice";

export default function ExpenseList() {
  const dispatch = useDispatch();
  const expenses = useSelector(selectExpenses);
  const members = useSelector((state) => state.split.members);

  const handleDelete = (expense) => {
    const confirmed = window.confirm(
      `Delete "${expense.description}"?`
    );
    if (confirmed) {
      dispatch(deleteExpense(expense.id));
    }
  };

  if (expenses.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center shadow-sm">
        <p className="text-sm text-slate-500">
          No expenses yet. Add the first one above.
        </p>
      </div>
    );
  }

  const sorted = [...expenses].reverse();

  return (
    <div className="space-y-3">
      {sorted.map((exp) => {
        const isEveryone =
          members.length > 0 &&
          members.every((m) => exp.splitAmong.includes(m));

        return (
          <div
            key={exp.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="break-words font-semibold text-slate-900">
                  {exp.description}
                </p>
                <p className="mt-0.5 text-lg font-bold text-indigo-600">
                  ₹{exp.amount.toFixed(2)}
                </p>
                <p className="mt-1 break-words text-xs text-slate-500">
                  Paid by{" "}
                  <span className="font-medium text-slate-700">
                    {exp.paidBy}
                  </span>
                </p>
                <p className="mt-0.5 break-words text-xs text-slate-500">
                  Split among:{" "}
                  <span className="font-medium text-slate-700">
                    {isEveryone ? "Everyone" : exp.splitAmong.join(", ")}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(exp)}
                aria-label={`Delete ${exp.description}`}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
