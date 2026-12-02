import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { ArrowLeft, ArrowRight, Check, Copy, Share2, Sparkles } from "lucide-react";
import {
  computeBalances,
  computeSettlements,
  formatINR,
} from "../utils/settle";

export default function Balances({ onBack }) {
  const { groupName, members, expenses } = useSelector((state) => state.split);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    document.title = groupName ? `${groupName} · SplitBill` : "SplitBill";
  }, [groupName]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const balances = useMemo(
    () => computeBalances(members, expenses),
    [members, expenses]
  );

  const settlements = useMemo(
    () => computeSettlements(balances),
    [balances]
  );

  const totalPaise = useMemo(
    () =>
      expenses.reduce(
        (sum, exp) => sum + Math.round((Number(exp.amount) || 0) * 100),
        0
      ),
    [expenses]
  );

  const summaryText = useMemo(() => {
    const title = groupName || "SplitBill";
    const lines = [
      `${title} — SplitBill`,
      `Total spent: ${formatINR(totalPaise)}`,
      "",
      "Settle up:",
    ];
    if (settlements.length === 0) {
      lines.push("All settled. Nobody owes anything.");
    } else {
      for (const s of settlements) {
        lines.push(`${s.from} pays ${s.to} ${formatINR(s.paise)}`);
      }
    }
    return lines.join("\n");
  }, [groupName, totalPaise, settlements]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable or denied
    }
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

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
            {groupName || "Balances"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Total spent: {formatINR(totalPaise)}
          </p>
        </header>

        <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Who owes what
          </h2>
          <ul className="divide-y divide-slate-100">
            {members.map((member) => {
              const net = balances[member] ?? 0;
              return (
                <li
                  key={member}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800">
                    {member}
                  </span>
                  {net > 0 ? (
                    <span className="shrink-0 text-sm font-semibold text-emerald-600">
                      gets {formatINR(net)}
                    </span>
                  ) : net < 0 ? (
                    <span className="shrink-0 text-sm font-semibold text-rose-600">
                      owes {formatINR(-net)}
                    </span>
                  ) : (
                    <span className="shrink-0 text-sm font-medium text-slate-400">
                      settled up
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Settle up
          </h2>
          {settlements.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">
              All settled. Nobody owes anything.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {settlements.map((s) => (
                <li
                  key={`${s.from}-${s.to}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3"
                >
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900">
                    <span className="break-words font-semibold">{s.from}</span>
                    <span className="text-slate-500">pays</span>
                    <span className="break-words font-semibold">{s.to}</span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-indigo-500"
                      aria-hidden="true"
                    />
                  </div>
                  <span className="shrink-0 text-sm font-bold text-indigo-600">
                    {formatINR(s.paise)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy summary</span>
              </>
            )}
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            <span>Share on WhatsApp</span>
          </a>
        </div>

        <footer className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>SplitBill · Balances &amp; Settle Up</span>
        </footer>
      </div>
    </div>
  );
}
