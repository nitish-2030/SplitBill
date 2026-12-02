import { createSlice, nanoid } from "@reduxjs/toolkit";

const initialState = {
  groupName: "",
  members: [],
  expenses: [],
};

const splitSlice = createSlice({
  name: "split",
  initialState,
  reducers: {
    setGroupName(state, action) {
      state.groupName = action.payload;
    },
    addMember(state, action) {
      const trimmed = String(action.payload ?? "").trim();
      if (!trimmed) return;
      const exists = state.members.some(
        (member) => member.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return;
      state.members.push(trimmed);
    },
    removeMember(state, action) {
      const name = action.payload;
      const usedInExpense = state.expenses.some(
        (exp) => exp.paidBy === name || exp.splitAmong.includes(name)
      );
      if (usedInExpense) return;
      state.members = state.members.filter((member) => member !== name);
    },
    addExpense: {
      prepare(description, amount, paidBy, splitAmong) {
        return {
          payload: {
            id: nanoid(),
            description: String(description ?? "").trim(),
            amount: Math.round((Number(amount) || 0) * 100) / 100,
            paidBy,
            splitAmong,
            createdAt: Date.now(),
          },
        };
      },
      reducer(state, action) {
        const { description, amount, paidBy, splitAmong } = action.payload;
        if (!description) return;
        if (amount <= 0) return;
        if (!state.members.includes(paidBy)) return;
        if (!Array.isArray(splitAmong) || splitAmong.length === 0) return;
        if (splitAmong.some((name) => !state.members.includes(name))) return;
        state.expenses.push(action.payload);
      },
    },
    deleteExpense(state, action) {
      state.expenses = state.expenses.filter(
        (exp) => exp.id !== action.payload
      );
    },
    resetAll() {
      return initialState;
    },
  },
});

export const {
  setGroupName,
  addMember,
  removeMember,
  addExpense,
  deleteExpense,
  resetAll,
} = splitSlice.actions;

export const selectExpenses = (state) => state.split.expenses;
export const selectTotalSpent = (state) =>
  state.split.expenses.reduce((sum, exp) => sum + exp.amount, 0);

export default splitSlice.reducer;
