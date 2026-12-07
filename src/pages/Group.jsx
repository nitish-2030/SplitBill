import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import {
  addMember,
  addPayment,
  deleteExpense,
  deleteGroup,
  deletePayment,
  importState,
  removeMember,
  renameGroup,
  renameMember,
  restoreExpense,
  selectGroupById,
  setMemberUpi,
} from "../redux/splitSlice";
import { isValidV2State } from "../redux/migrate";
import {
  CATEGORIES,
  buildSummaryText,
  buildUpiLink,
  computeBalances,
  computeSettlements,
  exportCSV,
  formatDate,
  formatINR,
  toLocalDateISO,
} from "../utils/settle";
import { getCategoryMeta } from "../utils/categories";
import { useToast } from "../context/toast";
import ThemeToggle from "../components/ThemeToggle";
import ExpenseForm from "../components/ExpenseForm";
import ExpenseList from "../components/ExpenseList";

const TABS = [
  { id: "expenses", label: "Expenses" },
  { id: "balances", label: "Balances" },
  { id: "insights", label: "Insights" },
  { id: "settings", label: "Settings" },
];

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function slugify(name) {
  return (
    String(name ?? "group")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "group"
  );
}

function MemberRow({ group, member, isUsed }) {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [name, setName] = useState(member.name);
  const [upi, setUpi] = useState(member.upi ?? "");
  const [error, setError] = useState("");

  const trimmedName = name.trim();
  const trimmedUpi = upi.trim();
  const dirty =
    trimmedName !== member.name || trimmedUpi !== (member.upi ?? "");

  const handleSave = (e) => {
    e.preventDefault();
    if (!trimmedName) {
      setError("Member name cannot be empty.");
      return;
    }
    const duplicate = group.members.some(
      (m) =>
        m.id !== member.id &&
        m.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      setError(`"${trimmedName}" already exists in this group.`);
      return;
    }

    if (trimmedName !== member.name) {
      dispatch(
        renameMember({
          groupId: group.id,
          memberId: member.id,
          name: trimmedName,
        })
      );
    }
    if (trimmedUpi !== (member.upi ?? "")) {
      dispatch(
        setMemberUpi({
          groupId: group.id,
          memberId: member.id,
          upi: trimmedUpi,
        })
      );
    }
    setError("");
    showToast({ message: `Updated ${trimmedName}` });
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50"
    >
      <div className="space-y-2">
        <div>
          <label
            htmlFor={`member-name-${member.id}`}
            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Name
          </label>
          <input
            id={`member-name-${member.id}`}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError("");
            }}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label
            htmlFor={`member-upi-${member.id}`}
            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            UPI ID (optional)
          </label>
          <input
            id={`member-upi-${member.id}`}
            type="text"
            value={upi}
            onChange={(e) => setUpi(e.target.value)}
            placeholder="e.g. name@upi"
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400"
          >
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="submit"
            disabled={!dirty}
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
          >
            Save
          </button>

          <button
            type="button"
            disabled={isUsed}
            onClick={() =>
              dispatch(removeMember({ groupId: group.id, memberId: member.id }))
            }
            title={
              isUsed
                ? "Cannot remove: member is used in an expense or payment"
                : `Remove ${member.name}`
            }
            aria-label={
              isUsed
                ? `Cannot remove ${member.name} because they are used in an expense or payment`
                : `Remove ${member.name}`
            }
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500/40 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/50 dark:disabled:border-slate-800 dark:disabled:bg-slate-900 dark:disabled:text-slate-600"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isUsed ? "In use" : "Remove"}</span>
          </button>
        </div>
      </div>
    </form>
  );
}

export default function Group() {
  const { groupId } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const group = useSelector(selectGroupById(groupId));
  const fullSplitState = useSelector((state) => state.split);

  const [activeTab, setActiveTab] = useState("expenses");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  const [renameDraft, setRenameDraft] = useState(null);
  const [newMemberName, setNewMemberName] = useState("");
  const [newMemberUpi, setNewMemberUpi] = useState("");
  const [memberError, setMemberError] = useState("");
  const fileInputRef = useRef(null);

  useEffect(() => {
    document.title = group?.name ? `${group.name} · SplitBill` : "Group not found · SplitBill";
  }, [group?.name]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const memberById = useMemo(
    () => new Map((group?.members ?? []).map((m) => [m.id, m])),
    [group?.members]
  );

  const totalPaise = useMemo(
    () =>
      (group?.expenses ?? []).reduce(
        (sum, exp) => sum + (exp.amountPaise || 0),
        0
      ),
    [group?.expenses]
  );

  const filteredExpenses = useMemo(() => {
    if (!group) return [];
    const q = searchQuery.trim().toLowerCase();
    return group.expenses.filter((exp) => {
      if (selectedCategory !== "all" && exp.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const payerName = (memberById.get(exp.paidById)?.name ?? "").toLowerCase();
      return (
        exp.description.toLowerCase().includes(q) || payerName.includes(q)
      );
    });
  }, [group, searchQuery, selectedCategory, memberById]);

  const balances = useMemo(() => computeBalances(group), [group]);
  const settlements = useMemo(() => computeSettlements(balances), [balances]);
  const summaryText = useMemo(() => buildSummaryText(group), [group]);

  const usedMemberIds = useMemo(() => {
    const used = new Set();
    if (!group) return used;
    for (const exp of group.expenses) {
      used.add(exp.paidById);
      for (const mid of Object.keys(exp.splits ?? {})) used.add(mid);
    }
    for (const p of group.payments) {
      used.add(p.fromId);
      used.add(p.toId);
    }
    return used;
  }, [group]);

  const insights = useMemo(() => {
    if (!group) return null;
    const expenses = group.expenses;
    const memberCount = group.members.length;
    const avgPerMember =
      memberCount > 0 ? Math.round(totalPaise / memberCount) : 0;

    let biggest = null;
    const byCategory = {};
    const byPayer = {};

    for (const m of group.members) {
      byPayer[m.id] = 0;
    }

    for (const exp of expenses) {
      if (!biggest || exp.amountPaise > biggest.amountPaise) {
        biggest = exp;
      }
      byCategory[exp.category] =
        (byCategory[exp.category] ?? 0) + exp.amountPaise;
      byPayer[exp.paidById] = (byPayer[exp.paidById] ?? 0) + exp.amountPaise;
    }

    const categoryRows = Object.entries(byCategory)
      .filter(([, amt]) => amt > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, amt]) => ({
        category: cat,
        amountPaise: amt,
        pct: totalPaise > 0 ? Math.round((amt / totalPaise) * 100) : 0,
      }));

    const maxPaid = Math.max(1, ...Object.values(byPayer));
    const payerRows = group.members
      .map((m) => ({
        member: m,
        amountPaise: byPayer[m.id] ?? 0,
        pctOfTotal:
          totalPaise > 0
            ? Math.round(((byPayer[m.id] ?? 0) / totalPaise) * 100)
            : 0,
        barPct: Math.round(((byPayer[m.id] ?? 0) / maxPaid) * 100),
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise);

    return {
      avgPerMember,
      biggest,
      categoryRows,
      payerRows,
    };
  }, [group, totalPaise]);

  if (!group) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-slate-50 px-4 py-6 text-slate-900 sm:py-10 dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-6 flex justify-end">
            <ThemeToggle />
          </div>
          <main className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Group not found
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              This group does not exist or may have been deleted.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to groups</span>
            </Link>
          </main>
        </div>
      </div>
    );
  }

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setFormOpen(true);
  };

  const handleEditExpense = (expense) => {
    setEditingExpense(expense);
    setFormOpen(true);
  };

  const handleDeleteExpense = (expense) => {
    dispatch(deleteExpense({ groupId: group.id, expenseId: expense.id }));
    showToast({
      message: "Expense deleted",
      duration: 5000,
      action: {
        label: "Undo",
        onClick: () =>
          dispatch(restoreExpense({ groupId: group.id, expense })),
      },
    });
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ message: "Could not access clipboard", tone: "error" });
    }
  };

  const renameValue = renameDraft ?? group.name;

  const handleRenameGroup = (e) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    dispatch(renameGroup({ groupId: group.id, name: trimmed }));
    setRenameDraft(null);
    showToast({ message: "Group renamed" });
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    const trimmed = newMemberName.trim();
    if (!trimmed) {
      setMemberError("Enter a member name.");
      return;
    }
    const duplicate = group.members.some(
      (m) => m.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setMemberError(`"${trimmed}" is already in the group.`);
      return;
    }
    dispatch(
      addMember({
        groupId: group.id,
        name: trimmed,
        upi: newMemberUpi.trim() || undefined,
      })
    );
    setNewMemberName("");
    setNewMemberUpi("");
    setMemberError("");
    showToast({ message: `Added ${trimmed}` });
  };

  const handleExportCSV = () => {
    const csv = exportCSV(group);
    downloadBlob(csv, `${slugify(group.name)}-expenses.csv`, "text/csv;charset=utf-8");
    showToast({ message: "CSV exported" });
  };

  const handleBackupJSON = () => {
    const json = JSON.stringify(fullSplitState, null, 2);
    downloadBlob(
      json,
      `splitbill-backup-${toLocalDateISO()}.json`,
      "application/json"
    );
    showToast({ message: "Backup JSON downloaded" });
  };

  const handleRestoreJSON = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!isValidV2State(parsed)) {
        showToast({ message: "Invalid SplitBill backup file.", tone: "error" });
        return;
      }
      const groupCount = Object.keys(parsed.groups).length;
      const confirmed = window.confirm(
        `Restore backup with ${groupCount} ${groupCount === 1 ? "group" : "groups"}? This will replace your current data.`
      );
      if (!confirmed) return;
      dispatch(importState(parsed));
      showToast({ message: "Backup restored" });
      if (!parsed.groups[group.id]) {
        const firstId = Object.keys(parsed.groups)[0];
        navigate(firstId ? `/g/${firstId}` : "/");
      }
    } catch {
      showToast({ message: "Could not read backup JSON file.", tone: "error" });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteGroup = () => {
    const confirmed = window.confirm(
      `Delete "${group.name}" and all its expenses? This cannot be undone.`
    );
    if (!confirmed) return;
    dispatch(deleteGroup(group.id));
    showToast({ message: `Deleted "${group.name}"` });
    navigate("/");
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
  const sortedPayments = [...group.payments].sort(
    (a, b) =>
      String(b.date ?? "").localeCompare(String(a.date ?? "")) ||
      (b.createdAt ?? 0) - (a.createdAt ?? 0)
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 px-4 pb-24 pt-6 text-slate-900 sm:pt-8 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto w-full max-w-md">
        {/* Header */}
        <header className="mb-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <Link
              to="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 hover:text-indigo-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:text-indigo-400 dark:hover:bg-slate-900 dark:hover:text-indigo-300"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Groups</span>
            </Link>
            <ThemeToggle />
          </div>

          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {group.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {group.members.length}{" "}
            {group.members.length === 1 ? "member" : "members"} · Total{" "}
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {formatINR(totalPaise)}
            </span>
          </p>
        </header>

        {/* 4 Tabs */}
        <nav
          role="tablist"
          aria-label="Group sections"
          className="mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] rounded-xl px-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                  selected
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* TAB 1: EXPENSES */}
        {activeTab === "expenses" && (
          <div role="tabpanel" aria-label="Expenses" className="space-y-4">
            {group.members.length === 0 ? (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5 text-center shadow-sm dark:border-indigo-900/60 dark:bg-indigo-950/40">
                <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                  Add members before logging expenses
                </p>
                <p className="mt-1 text-xs text-indigo-700 dark:text-indigo-300">
                  Go to Settings to add everyone in this group.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Add members in Settings</span>
                </button>
              </div>
            ) : (
              <>
                {/* Search */}
                <div className="relative">
                  <label htmlFor="expense-search" className="sr-only">
                    Search expenses
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="expense-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search description or payer..."
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 shadow-sm transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                      className="absolute right-1 top-1/2 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 dark:hover:text-slate-200"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Category chips */}
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Filter by category"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    aria-pressed={selectedCategory === "all"}
                    className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                      selectedCategory === "all"
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    All
                  </button>
                  {CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    const { label } = getCategoryMeta(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-full border px-3.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                          active
                            ? "border-indigo-600 bg-indigo-600 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <ExpenseList
                  group={group}
                  expenses={filteredExpenses}
                  hasActiveFilters={
                    Boolean(searchQuery.trim()) || selectedCategory !== "all"
                  }
                  onEdit={handleEditExpense}
                  onDelete={handleDeleteExpense}
                />
              </>
            )}
          </div>
        )}

        {/* TAB 2: BALANCES */}
        {activeTab === "balances" && (
          <div role="tabpanel" aria-label="Balances" className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Net balances
              </h2>
              {group.members.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No members in this group yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.members.map((member) => {
                    const net = balances[member.id] ?? 0;
                    return (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <span className="min-w-0 flex-1 break-words text-sm font-medium text-slate-800 dark:text-slate-200">
                          {member.name}
                        </span>
                        {net > 0 ? (
                          <span className="shrink-0 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                            gets {formatINR(net)}
                          </span>
                        ) : net < 0 ? (
                          <span className="shrink-0 text-sm font-semibold text-rose-600 dark:text-rose-400">
                            owes {formatINR(-net)}
                          </span>
                        ) : (
                          <span className="shrink-0 text-sm font-medium text-slate-500 dark:text-slate-400">
                            settled up
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Settle up
              </h2>
              {settlements.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                  All settled. Nobody owes anything.
                </p>
              ) : (
                <ul className="space-y-3">
                  {settlements.map((s) => {
                    const fromMember = memberById.get(s.fromId);
                    const toMember = memberById.get(s.toId);
                    const fromName = fromMember?.name ?? "Unknown";
                    const toName = toMember?.name ?? "Unknown";
                    const upiHref = toMember?.upi
                      ? buildUpiLink({
                          upi: toMember.upi,
                          name: toName,
                          paise: s.paise,
                        })
                      : null;

                    return (
                      <li
                        key={`${s.fromId}-${s.toId}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-white">
                            <span className="break-words font-semibold">
                              {fromName}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              pays
                            </span>
                            <span className="break-words font-semibold">
                              {toName}
                            </span>
                            <ArrowRight
                              className="h-3.5 w-3.5 shrink-0 text-indigo-500"
                              aria-hidden="true"
                            />
                          </div>
                          <span className="shrink-0 text-sm font-bold text-indigo-600 dark:text-indigo-400">
                            {formatINR(s.paise)}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              dispatch(
                                addPayment({
                                  groupId: group.id,
                                  fromId: s.fromId,
                                  toId: s.toId,
                                  amountPaise: s.paise,
                                })
                              );
                              showToast({
                                message: `Recorded payment from ${fromName} to ${toName}`,
                              });
                            }}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            <span>Mark as paid</span>
                          </button>

                          {upiHref && (
                            <a
                              href={upiHref}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                            >
                              <ExternalLink
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Pay via UPI</span>
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Payments history */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Payments history
              </h2>
              {sortedPayments.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No recorded payments yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sortedPayments.map((p) => {
                    const fromName = memberById.get(p.fromId)?.name ?? "Unknown";
                    const toName = memberById.get(p.toId)?.name ?? "Unknown";
                    return (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium text-slate-800 dark:text-slate-200">
                            {fromName} paid {toName}{" "}
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatINR(p.amountPaise)}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatDate(p.date)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            dispatch(
                              deletePayment({
                                groupId: group.id,
                                paymentId: p.id,
                              })
                            );
                            showToast({ message: "Payment removed" });
                          }}
                          aria-label={`Delete payment from ${fromName} to ${toName}`}
                          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 focus:outline-none focus:ring-2 focus:ring-rose-500/40 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Share summary */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleCopySummary}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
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
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>Share on WhatsApp</span>
              </a>
            </div>
          </div>
        )}

        {/* TAB 3: INSIGHTS */}
        {activeTab === "insights" && insights && (
          <div role="tabpanel" aria-label="Insights" className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total spent
                </p>
                <p className="mt-1 break-words text-lg font-bold text-slate-900 dark:text-white">
                  {formatINR(totalPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Average / member
                </p>
                <p className="mt-1 break-words text-lg font-bold text-slate-900 dark:text-white">
                  {formatINR(insights.avgPerMember)}
                </p>
              </div>
            </div>

            {insights.biggest && (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  <Award className="h-4 w-4" aria-hidden="true" />
                  <span>Biggest expense</span>
                </div>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-base font-semibold text-slate-900 dark:text-white">
                      {insights.biggest.description}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Paid by{" "}
                      {memberById.get(insights.biggest.paidById)?.name ??
                        "Unknown"}{" "}
                      · {formatDate(insights.biggest.date)}
                    </p>
                  </div>
                  <span className="shrink-0 text-base font-bold text-indigo-600 dark:text-indigo-400">
                    {formatINR(insights.biggest.amountPaise)}
                  </span>
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Spending by category
              </h2>
              {insights.categoryRows.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Add expenses to see category breakdowns.
                </p>
              ) : (
                <ul className="space-y-3">
                  {insights.categoryRows.map((row) => {
                    const { label, barClass } = getCategoryMeta(row.category);
                    return (
                      <li key={row.category}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {label}
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {formatINR(row.amountPaise)} ({row.pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${barClass}`}
                            style={{ width: `${Math.max(row.pct, 2)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Who paid how much
              </h2>
              {group.members.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No members yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {insights.payerRows.map((row) => (
                    <li key={row.member.id}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate font-semibold text-slate-800 dark:text-slate-200">
                          {row.member.name}
                        </span>
                        <span className="shrink-0 text-slate-600 dark:text-slate-400">
                          {formatINR(row.amountPaise)} ({row.pctOfTotal}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-indigo-600 dark:bg-indigo-500"
                          style={{
                            width: `${row.amountPaise > 0 ? Math.max(row.barPct, 2) : 0}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* TAB 4: SETTINGS */}
        {activeTab === "settings" && (
          <div role="tabpanel" aria-label="Settings" className="space-y-5">
            {/* Rename group */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Group details
              </h2>
              <form onSubmit={handleRenameGroup} className="space-y-3">
                <div>
                  <label
                    htmlFor="rename-group-input"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Group name
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="rename-group-input"
                      type="text"
                      value={renameValue}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={
                        !renameValue.trim() ||
                        renameValue.trim() === group.name
                      }
                      className="min-h-[44px] shrink-0 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>
            </section>

            {/* Manage members */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Members ({group.members.length})
              </h2>

              <form onSubmit={handleAddMember} className="mb-4 space-y-2.5">
                <div>
                  <label
                    htmlFor="add-member-name"
                    className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    Add member
                  </label>
                  <input
                    id="add-member-name"
                    type="text"
                    value={newMemberName}
                    onChange={(e) => {
                      setNewMemberName(e.target.value);
                      if (memberError) setMemberError("");
                    }}
                    placeholder="Friend's name"
                    aria-invalid={Boolean(memberError)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="add-member-upi"
                    className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                  >
                    UPI ID (optional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="add-member-upi"
                      type="text"
                      value={newMemberUpi}
                      onChange={(e) => setNewMemberUpi(e.target.value)}
                      placeholder="e.g. friend@upi"
                      className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
                {memberError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {memberError}
                  </p>
                )}
              </form>

              <div className="space-y-3">
                {group.members.map((member) => (
                  <MemberRow
                    key={`${member.id}:${member.name}:${member.upi ?? ""}`}
                    group={group}
                    member={member}
                    isUsed={usedMemberIds.has(member.id)}
                  />
                ))}
              </div>
            </section>

            {/* Export & Backup */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
                Export &amp; Backup
              </h2>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleBackupJSON}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Backup JSON</span>
                </button>

                <div>
                  <label
                    htmlFor="restore-json-input"
                    className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 focus-within:ring-2 focus-within:ring-indigo-500/40 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Restore JSON</span>
                    <input
                      ref={fileInputRef}
                      id="restore-json-input"
                      type="file"
                      accept="application/json,.json"
                      onChange={handleRestoreJSON}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* Delete group */}
            <section className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 shadow-sm dark:border-rose-900/60 dark:bg-rose-950/20">
              <h2 className="mb-1 text-base font-semibold text-rose-800 dark:text-rose-300">
                Danger zone
              </h2>
              <p className="mb-3 text-xs text-rose-700 dark:text-rose-400">
                Permanently delete this group and all its expenses and payments.
              </p>
              <button
                type="button"
                onClick={handleDeleteGroup}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete group</span>
              </button>
            </section>
          </div>
        )}
      </div>

      {/* Floating Add Expense button */}
      {activeTab === "expenses" && group.members.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 mx-auto flex max-w-md justify-end px-4">
          <button
            type="button"
            onClick={handleOpenAddExpense}
            aria-label="Add expense"
            className="pointer-events-auto inline-flex min-h-[48px] items-center gap-2 rounded-full bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 active:bg-indigo-800"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Add expense</span>
          </button>
        </div>
      )}

      {formOpen && (
        <ExpenseForm
          group={group}
          expense={editingExpense}
          onClose={() => {
            setFormOpen(false);
            setEditingExpense(null);
          }}
        />
      )}
    </div>
  );
}
