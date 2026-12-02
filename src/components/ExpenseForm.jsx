import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { addExpense } from "../redux/splitSlice";

export default function ExpenseForm() {
  const dispatch = useDispatch();
  const members = useSelector((state) => state.split.members);

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(members[0] ?? "");
  const [splitAmong, setSplitAmong] = useState(() => [...members]);

  const descRef = useRef(null);

  const descError = description.length > 0 && !description.trim();
  const amountNum = parseFloat(amount);
  const amountError = amount !== "" && (isNaN(amountNum) || amountNum <= 0);
  const splitError = splitAmong.length === 0;
  const perPerson =
    !isNaN(amountNum) && amountNum > 0 && splitAmong.length > 0
      ? (amountNum / splitAmong.length).toFixed(2)
      : null;

  const allSelected = members.every((m) => splitAmong.includes(m));

  const toggleMember = (member) => {
    setSplitAmong((prev) =>
      prev.includes(member)
        ? prev.filter((m) => m !== member)
        : [...prev, member]
    );
  };

  const toggleAll = () => {
    setSplitAmong(allSelected ? [] : [...members]);
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    const trimmedDesc = description.trim();
    const parsedAmount = parseFloat(amount);

    if (!trimmedDesc || isNaN(parsedAmount) || parsedAmount <= 0 || splitAmong.length === 0) {
      return;
    }

    dispatch(addExpense(trimmedDesc, parsedAmount, paidBy, splitAmong));
    setDescription("");
    setAmount("");
    descRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="mb-4 text-base font-semibold text-slate-900">
        Add Expense
      </h2>

      <div className="space-y-4">
        {/* Description */}
        <div>
          <label
            htmlFor="exp-desc"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Description
          </label>
          <input
            ref={descRef}
            id="exp-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="e.g. Dinner, Cab, Groceries"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {descError && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              Description cannot be empty.
            </p>
          )}
        </div>

        {/* Amount */}
        <div>
          <label
            htmlFor="exp-amount"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Amount (₹)
          </label>
          <input
            id="exp-amount"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="0.00"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {amountError && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              Amount must be greater than 0.
            </p>
          )}
        </div>

        {/* Paid by */}
        <div>
          <label
            htmlFor="exp-paidby"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Paid by
          </label>
          <select
            id="exp-paidby"
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {members.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Split among */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="block text-sm font-medium text-slate-700">
              Split among
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="rounded text-xs font-medium text-indigo-600 transition hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              {allSelected ? "Clear" : "Select all"}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const checked = splitAmong.includes(m);
              return (
                <label
                  key={m}
                  className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border py-1 pl-2 pr-3 text-sm font-medium transition focus-within:ring-2 focus-within:ring-indigo-500/30 ${
                    checked
                      ? "border-indigo-300 bg-indigo-100 text-indigo-800"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMember(m)}
                    className="sr-only"
                  />
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                      checked
                        ? "border-indigo-400 bg-indigo-600 text-white"
                        : "border-slate-300 bg-white"
                    }`}
                    aria-hidden="true"
                  >
                    {checked && "✓"}
                  </span>
                  <span className="min-w-0 truncate">{m}</span>
                </label>
              );
            })}
          </div>
          {splitError && (
            <p className="mt-1 text-xs font-medium text-rose-600">
              Select at least one person.
            </p>
          )}
        </div>

        {/* Per-person preview */}
        {perPerson && (
          <p className="rounded-xl bg-indigo-50 px-3.5 py-2.5 text-center text-sm font-medium text-indigo-800">
            Each pays ₹{perPerson}
          </p>
        )}

        {/* Submit */}
        <button
          type="submit"
          className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 active:bg-indigo-800"
        >
          Add Expense
        </button>
      </div>
    </form>
  );
}
