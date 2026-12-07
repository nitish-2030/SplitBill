import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { nanoid } from "@reduxjs/toolkit";
import {
  ChevronRight,
  Plus,
  Sparkles,
  Users,
  Wand2,
} from "lucide-react";
import { createGroup, selectGroupsMap } from "../redux/splitSlice";
import {
  computeSplits,
  formatDate,
  formatINR,
  toLocalDateISO,
} from "../utils/settle";
import ThemeToggle from "../components/ThemeToggle";

function getLastActivityMs(group) {
  let latest = group.createdAt || 0;
  for (const exp of group.expenses ?? []) {
    const t = exp.updatedAt ?? exp.createdAt ?? 0;
    if (t > latest) latest = t;
  }
  for (const p of group.payments ?? []) {
    if ((p.createdAt ?? 0) > latest) latest = p.createdAt;
  }
  return latest;
}

function buildDemoGroupPayload() {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const today = toLocalDateISO(now);
  const yesterday = toLocalDateISO(now - dayMs);
  const twoDaysAgo = toLocalDateISO(now - 2 * dayMs);
  const threeDaysAgo = toLocalDateISO(now - 3 * dayMs);

  const aarav = { id: nanoid(), name: "Aarav", upi: "aarav@upi" };
  const diya = { id: nanoid(), name: "Diya", upi: "diya@okicici" };
  const kabir = { id: nanoid(), name: "Kabir" };
  const meera = { id: nanoid(), name: "Meera" };
  const members = [aarav, diya, kabir, meera];
  const allIds = members.map((m) => m.id);

  const exp1Splits = computeSplits({
    amountPaise: 1200000,
    splitType: "equal",
    participants: allIds,
  }).splits;

  const exp2Splits = computeSplits({
    amountPaise: 325000,
    splitType: "exact",
    participants: allIds,
    input: {
      [aarav.id]: 95000,
      [diya.id]: 80000,
      [kabir.id]: 85000,
      [meera.id]: 65000,
    },
  }).splits;

  const exp3Splits = computeSplits({
    amountPaise: 240000,
    splitType: "shares",
    participants: [aarav.id, kabir.id, meera.id],
    input: {
      [aarav.id]: 2,
      [kabir.id]: 1,
      [meera.id]: 1,
    },
  }).splits;

  const exp4Splits = computeSplits({
    amountPaise: 450000,
    splitType: "percent",
    participants: allIds,
    input: {
      [aarav.id]: 25,
      [diya.id]: 25,
      [kabir.id]: 30,
      [meera.id]: 20,
    },
  }).splits;

  const exp5Splits = computeSplits({
    amountPaise: 86000,
    splitType: "equal",
    participants: allIds,
  }).splits;

  return {
    name: "Goa Trip",
    members,
    expenses: [
      {
        id: nanoid(),
        description: "Airbnb Beach Villa (2 nights)",
        amountPaise: 1200000,
        paidById: aarav.id,
        splitType: "equal",
        splits: exp1Splits,
        category: "stay",
        date: threeDaysAgo,
        createdAt: now - 3 * dayMs,
        updatedAt: now - 3 * dayMs,
      },
      {
        id: nanoid(),
        description: "Baga Shack Dinner",
        amountPaise: 325000,
        paidById: diya.id,
        splitType: "exact",
        splits: exp2Splits,
        category: "food",
        date: twoDaysAgo,
        createdAt: now - 2 * dayMs,
        updatedAt: now - 2 * dayMs,
      },
      {
        id: nanoid(),
        description: "Scooter Rentals & Fuel",
        amountPaise: 240000,
        paidById: kabir.id,
        splitType: "shares",
        splits: exp3Splits,
        category: "travel",
        date: yesterday,
        createdAt: now - dayMs,
        updatedAt: now - dayMs,
      },
      {
        id: nanoid(),
        description: "Parasailing & Water Sports",
        amountPaise: 450000,
        paidById: aarav.id,
        splitType: "percent",
        splits: exp4Splits,
        category: "fun",
        date: yesterday,
        createdAt: now - dayMs + 3600000,
        updatedAt: now - dayMs + 3600000,
      },
      {
        id: nanoid(),
        description: "Snacks, Water & Sunscreen",
        amountPaise: 86000,
        paidById: meera.id,
        splitType: "equal",
        splits: exp5Splits,
        category: "shopping",
        date: today,
        createdAt: now,
        updatedAt: now,
      },
    ],
    payments: [],
  };
}

export default function Home() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const groupsMap = useSelector(selectGroupsMap);
  const [groupName, setGroupName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "SplitBill";
  }, []);

  const groups = useMemo(() => {
    return Object.values(groupsMap).sort(
      (a, b) => getLastActivityMs(b) - getLastActivityMs(a)
    );
  }, [groupsMap]);

  const handleCreateGroup = (e) => {
    e.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed) {
      setError("Enter a group name to continue.");
      return;
    }
    const action = dispatch(createGroup({ name: trimmed }));
    setGroupName("");
    setError("");
    navigate(`/g/${action.payload.id}`);
  };

  const handleTryDemo = () => {
    const action = dispatch(createGroup(buildDemoGroupPayload()));
    navigate(`/g/${action.payload.id}`);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 px-4 py-6 text-slate-900 sm:py-10 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto w-full max-w-md">
        <header className="mb-6 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
              <Users className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                SplitBill
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Split group expenses fairly in INR
              </p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        {/* Create group form */}
        <section
          aria-labelledby="create-group-heading"
          className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2
              id="create-group-heading"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Create group
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              INR (₹)
            </span>
          </div>

          <form onSubmit={handleCreateGroup} className="space-y-3">
            <div>
              <label
                htmlFor="new-group-name"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Group name
              </label>
              <input
                id="new-group-name"
                type="text"
                value={groupName}
                onChange={(e) => {
                  setGroupName(e.target.value);
                  if (error) setError("");
                }}
                placeholder="e.g. Goa Trip, Flat 402"
                aria-invalid={Boolean(error)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
              />
              {error && (
                <p
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="submit"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create group</span>
              </button>
              <button
                type="button"
                onClick={handleTryDemo}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>Try demo group</span>
              </button>
            </div>
          </form>
        </section>

        {/* Groups list or empty state */}
        <section aria-labelledby="groups-list-heading">
          <h2
            id="groups-list-heading"
            className="mb-3 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
          >
            Your groups ({groups.length})
          </h2>

          {groups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No groups yet
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                1. Create a group · 2. Log who paid &amp; how to split · 3. Settle
                up in minimum transfers
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {groups.map((group) => {
                const totalPaise = (group.expenses ?? []).reduce(
                  (sum, exp) => sum + (exp.amountPaise || 0),
                  0
                );
                const lastActivity = getLastActivityMs(group);

                return (
                  <li key={group.id}>
                    <Link
                      to={`/g/${group.id}`}
                      className="flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-indigo-300 hover:shadow focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-base font-semibold text-slate-900 dark:text-white">
                          {group.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span>
                            {group.members.length}{" "}
                            {group.members.length === 1 ? "member" : "members"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {group.expenses.length}{" "}
                            {group.expenses.length === 1 ? "expense" : "expenses"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Active {formatDate(lastActivity)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                          {formatINR(totalPaise)}
                        </span>
                        <ChevronRight
                          className="h-4 w-4 text-slate-400 dark:text-slate-500"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <footer className="mt-6 flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>SplitBill · Saved locally in your browser</span>
        </footer>
      </div>
    </div>
  );
}
