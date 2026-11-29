import { useSelector } from "react-redux";
import { ArrowLeft, Sparkles } from "lucide-react";
import { selectTotalSpent } from "../redux/splitSlice";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from "../components/ExpenseList";

export default function Expenses({ onBack }) {
  const { groupName, members } = useSelector((state) => state.split);
  const totalSpent = useSelector(selectTotalSpent);

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <header className="mb-6">
          <button
            type="button"
            onClick={onBack}
            className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 transition hover:text-indigo-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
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
