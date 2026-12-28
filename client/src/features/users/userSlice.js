import { createResourceSlice } from "../../app/resourceSlice.js";
import { del, get, patch, post } from "../../services/api.js";

export const userApi = {
  updateProfile: (body) => patch("/users/me", body),
  changePassword: (body) => post("/auth/change-password", body),
  revokeSession: (id) => del(`/auth/sessions/${id}`),
  deleteAccount: (password) => del("/users/me", { password }),
};

const { reducer, thunks } = createResourceSlice("users", {
  sessions: { request: async () => (await get("/auth/sessions")).sessions, initial: [] },
});

export const fetchSessions = thunks.sessions;
export default reducer;
