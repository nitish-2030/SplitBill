import { configureStore } from "@reduxjs/toolkit";
import splitReducer from "./splitSlice";

export const store = configureStore({
  reducer: {
    split: splitReducer,
  },
});
