import { createSlice } from "@reduxjs/toolkit";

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
      state.members = state.members.filter(
        (member) => member !== action.payload
      );
    },
  },
});

export const { setGroupName, addMember, removeMember } = splitSlice.actions;
export default splitSlice.reducer;
