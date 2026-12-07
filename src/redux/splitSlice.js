import { createSlice, nanoid } from "@reduxjs/toolkit";
import { CATEGORIES, SPLIT_TYPES, toLocalDateISO } from "../utils/settle";
import { createEmptyV2State, isValidV2State } from "./migrate";

function isValidExpenseForGroup(exp, memberIds) {
  if (!exp || typeof exp !== "object") return false;
  if (typeof exp.id !== "string" || !exp.id) return false;
  if (typeof exp.description !== "string" || !exp.description.trim()) return false;
  if (!Number.isInteger(exp.amountPaise) || exp.amountPaise <= 0) return false;
  if (typeof exp.paidById !== "string" || !memberIds.has(exp.paidById)) return false;
  if (!SPLIT_TYPES.includes(exp.splitType)) return false;
  if (!CATEGORIES.includes(exp.category)) return false;
  if (typeof exp.date !== "string" || !exp.date.trim()) return false;
  if (!exp.splits || typeof exp.splits !== "object" || Array.isArray(exp.splits)) {
    return false;
  }

  const entries = Object.entries(exp.splits);
  if (entries.length === 0) return false;
  let sum = 0;
  for (const [mid, share] of entries) {
    if (!memberIds.has(mid)) return false;
    if (!Number.isInteger(share) || share < 0) return false;
    sum += share;
  }
  return sum === exp.amountPaise;
}

function isValidPaymentForGroup(payment, memberIds) {
  if (!payment || typeof payment !== "object") return false;
  if (typeof payment.id !== "string" || !payment.id) return false;
  if (typeof payment.fromId !== "string" || !memberIds.has(payment.fromId)) return false;
  if (typeof payment.toId !== "string" || !memberIds.has(payment.toId)) return false;
  if (payment.fromId === payment.toId) return false;
  if (!Number.isInteger(payment.amountPaise) || payment.amountPaise <= 0) return false;
  if (typeof payment.date !== "string" || !payment.date.trim()) return false;
  return true;
}

const initialState = createEmptyV2State();

const splitSlice = createSlice({
  name: "split",
  initialState,
  reducers: {
    createGroup: {
      prepare(input) {
        const raw =
          typeof input === "string"
            ? { name: input }
            : input && typeof input === "object"
              ? input
              : {};
        const now = Date.now();
        const rawMembers = Array.isArray(raw.members) ? raw.members : [];
        const members = rawMembers.map((m) =>
          typeof m === "string"
            ? { id: nanoid(), name: m }
            : {
                id: typeof m?.id === "string" && m.id ? m.id : nanoid(),
                name: String(m?.name ?? ""),
                ...(m?.upi ? { upi: String(m.upi).trim() } : {}),
              }
        );

        const rawExpenses = Array.isArray(raw.expenses) ? raw.expenses : [];
        const expenses = rawExpenses.map((exp) => ({
          ...exp,
          id: typeof exp?.id === "string" && exp.id ? exp.id : nanoid(),
          createdAt: typeof exp?.createdAt === "number" ? exp.createdAt : now,
          updatedAt: typeof exp?.updatedAt === "number" ? exp.updatedAt : now,
        }));

        const rawPayments = Array.isArray(raw.payments) ? raw.payments : [];
        const payments = rawPayments.map((p) => ({
          ...p,
          id: typeof p?.id === "string" && p.id ? p.id : nanoid(),
          createdAt: typeof p?.createdAt === "number" ? p.createdAt : now,
        }));

        return {
          payload: {
            id: nanoid(),
            name: String(raw.name ?? ""),
            currency: "INR",
            createdAt: now,
            members,
            expenses,
            payments,
          },
        };
      },
      reducer(state, action) {
        const { id, name, currency, createdAt, members, expenses, payments } =
          action.payload;
        const trimmedName = String(name ?? "").trim();
        if (!trimmedName) return;

        const cleanMembers = [];
        const seenNames = new Set();
        const memberIds = new Set();
        for (const m of members) {
          const mName = String(m?.name ?? "").trim();
          if (!mName) continue;
          const lower = mName.toLowerCase();
          if (seenNames.has(lower) || memberIds.has(m.id)) continue;
          seenNames.add(lower);
          memberIds.add(m.id);
          cleanMembers.push({
            id: m.id,
            name: mName,
            ...(m.upi ? { upi: m.upi } : {}),
          });
        }

        const cleanExpenses = expenses.filter((exp) =>
          isValidExpenseForGroup(exp, memberIds)
        );
        const cleanPayments = payments.filter((p) =>
          isValidPaymentForGroup(p, memberIds)
        );

        state.groups[id] = {
          id,
          name: trimmedName,
          currency: currency || "INR",
          createdAt,
          members: cleanMembers,
          expenses: cleanExpenses,
          payments: cleanPayments,
        };
      },
    },

    renameGroup(state, action) {
      const { groupId, name } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      const trimmed = String(name ?? "").trim();
      if (!trimmed) return;
      group.name = trimmed;
    },

    deleteGroup(state, action) {
      const groupId = action.payload;
      if (!state.groups[groupId]) return;
      delete state.groups[groupId];
    },

    addMember: {
      prepare({ groupId, name, upi }) {
        const trimmedUpi = upi !== undefined ? String(upi).trim() : "";
        return {
          payload: {
            groupId,
            id: nanoid(),
            name: String(name ?? "").trim(),
            ...(trimmedUpi ? { upi: trimmedUpi } : {}),
          },
        };
      },
      reducer(state, action) {
        const { groupId, id, name, upi } = action.payload ?? {};
        const group = state.groups[groupId];
        if (!group) return;
        const trimmed = String(name ?? "").trim();
        if (!trimmed) return;
        const duplicate = group.members.some(
          (m) => m.name.toLowerCase() === trimmed.toLowerCase()
        );
        if (duplicate) return;
        group.members.push({
          id,
          name: trimmed,
          ...(upi ? { upi } : {}),
        });
      },
    },

    renameMember(state, action) {
      const { groupId, memberId, name } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      const member = group.members.find((m) => m.id === memberId);
      if (!member) return;
      const trimmed = String(name ?? "").trim();
      if (!trimmed) return;
      const duplicate = group.members.some(
        (m) => m.id !== memberId && m.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) return;
      member.name = trimmed;
    },

    setMemberUpi(state, action) {
      const { groupId, memberId, upi } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      const member = group.members.find((m) => m.id === memberId);
      if (!member) return;
      const trimmed = String(upi ?? "").trim();
      if (trimmed) {
        member.upi = trimmed;
      } else {
        delete member.upi;
      }
    },

    removeMember(state, action) {
      const { groupId, memberId } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      const usedInExpense = group.expenses.some(
        (exp) =>
          exp.paidById === memberId ||
          Object.prototype.hasOwnProperty.call(exp.splits, memberId)
      );
      if (usedInExpense) return;
      const usedInPayment = group.payments.some(
        (p) => p.fromId === memberId || p.toId === memberId
      );
      if (usedInPayment) return;
      group.members = group.members.filter((m) => m.id !== memberId);
    },

    addExpense: {
      prepare({
        groupId,
        description,
        amountPaise,
        paidById,
        splitType,
        splits,
        category = "other",
        date,
      }) {
        const now = Date.now();
        return {
          payload: {
            groupId,
            expense: {
              id: nanoid(),
              description: String(description ?? "").trim(),
              amountPaise,
              paidById,
              splitType,
              splits: { ...(splits ?? {}) },
              category,
              date: date ? String(date).trim() : toLocalDateISO(now),
              createdAt: now,
              updatedAt: now,
            },
          },
        };
      },
      reducer(state, action) {
        const { groupId, expense } = action.payload ?? {};
        const group = state.groups[groupId];
        if (!group) return;
        const memberIds = new Set(group.members.map((m) => m.id));
        if (!isValidExpenseForGroup(expense, memberIds)) return;
        group.expenses.push(expense);
      },
    },

    updateExpense(state, action) {
      const {
        groupId,
        expenseId,
        description,
        amountPaise,
        paidById,
        splitType,
        splits,
        category,
        date,
      } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      const existing = group.expenses.find((e) => e.id === expenseId);
      if (!existing) return;

      const candidate = {
        ...existing,
        description: String(description ?? "").trim(),
        amountPaise,
        paidById,
        splitType,
        splits: { ...(splits ?? {}) },
        category: category ?? existing.category,
        date: date ? String(date).trim() : existing.date,
        updatedAt: Date.now(),
      };
      const memberIds = new Set(group.members.map((m) => m.id));
      if (!isValidExpenseForGroup(candidate, memberIds)) return;

      const index = group.expenses.findIndex((e) => e.id === expenseId);
      group.expenses[index] = candidate;
    },

    deleteExpense(state, action) {
      const { groupId, expenseId } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      group.expenses = group.expenses.filter((e) => e.id !== expenseId);
    },

    restoreExpense(state, action) {
      const { groupId, expense } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group || !expense) return;
      if (group.expenses.some((e) => e.id === expense.id)) return;
      const memberIds = new Set(group.members.map((m) => m.id));
      if (!isValidExpenseForGroup(expense, memberIds)) return;
      group.expenses.push(expense);
    },

    addPayment: {
      prepare({ groupId, fromId, toId, amountPaise, date }) {
        const now = Date.now();
        return {
          payload: {
            groupId,
            payment: {
              id: nanoid(),
              fromId,
              toId,
              amountPaise,
              date: date ? String(date).trim() : toLocalDateISO(now),
              createdAt: now,
            },
          },
        };
      },
      reducer(state, action) {
        const { groupId, payment } = action.payload ?? {};
        const group = state.groups[groupId];
        if (!group) return;
        const memberIds = new Set(group.members.map((m) => m.id));
        if (!isValidPaymentForGroup(payment, memberIds)) return;
        group.payments.push(payment);
      },
    },

    deletePayment(state, action) {
      const { groupId, paymentId } = action.payload ?? {};
      const group = state.groups[groupId];
      if (!group) return;
      group.payments = group.payments.filter((p) => p.id !== paymentId);
    },

    importState(state, action) {
      if (!isValidV2State(action.payload)) return state;
      return action.payload;
    },

    resetAll() {
      return createEmptyV2State();
    },
  },
});

export const {
  createGroup,
  renameGroup,
  deleteGroup,
  addMember,
  renameMember,
  setMemberUpi,
  removeMember,
  addExpense,
  updateExpense,
  deleteExpense,
  restoreExpense,
  addPayment,
  deletePayment,
  importState,
  resetAll,
} = splitSlice.actions;

export const selectGroupsMap = (state) => state.split.groups;
export const selectGroupById = (groupId) => (state) =>
  state.split.groups[groupId];

export default splitSlice.reducer;
