import { configureStore } from "@reduxjs/toolkit";
import splitReducer from "./splitSlice";
import { V2_STORAGE_KEY, loadPersisted } from "./migrate";

const preloaded = loadPersisted();

export const store = configureStore({
  reducer: {
    split: splitReducer,
  },
  preloadedState: { split: preloaded },
});

store.subscribe(() => {
  try {
    localStorage.setItem(V2_STORAGE_KEY, JSON.stringify(store.getState().split));
  } catch {
    // Ignore storage quota or private-mode errors
  }
});
