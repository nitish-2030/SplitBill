import { useEffect } from "react";
import { useSelector } from "react-redux";
import { ArrowLeft, Sparkles } from "lucide-react";
import { selectExpenses, selectTotalSpent } from "../redux/splitSlice";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from "../components/ExpenseList";

export default function Expenses({ onBack, onBalances }) {
  const { groupName, members } = useSelector((state) => state.split);
  const expenses = useSelector(selectExpenses);
  const totalSpent = useSelector(selectTotalSpent);

  useEffect(() => {
    document.title = groupName ? `${groupName} · SplitBill` : "SplitBill";
  }, [groupName]);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <header className="mb-6">
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1 rounded-lg text-sm font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900">
            {groupName || "Expenses"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {members.length} member{members.length !== 1 && "s"}
          </p>
        </header>

        <div className="mb-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Total spent</p>
          <p className="text-2xl font-bold text-slate-900">
            ₹{totalSpent.toFixed(2)}
          </p>
          <button
            type="button"
            disabled={expenses.length === 0}
            onClick={onBalances}
            className="mt-3 flex w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/30 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            View Balances →
          </button>
        </div>

        <ExpenseForm />
        <ExpenseList />

        <footer className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Day 2 of 3 · Expenses</span>
        </footer>
      </div>
    </div>
  );
}
