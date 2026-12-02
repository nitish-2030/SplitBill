import { configureStore } from "@reduxjs/toolkit";
import splitReducer from "./splitSlice";

const STORAGE_KEY = "splitbill:v1";

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.groupName === "string" &&
      Array.isArray(parsed.members) &&
      parsed.members.every((m) => typeof m === "string") &&
      Array.isArray(parsed.expenses)
    ) {
      return {
        groupName: parsed.groupName,
        members: parsed.members,
        expenses: parsed.expenses,
      };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

const loaded = loadState();

export const store = configureStore({
  reducer: {
    split: splitReducer,
  },
  preloadedState: loaded ? { split: loaded } : undefined,
});

store.subscribe(() => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store.getState().split));
  } catch {
    // Ignore storage quota or private-mode errors
  }
});
