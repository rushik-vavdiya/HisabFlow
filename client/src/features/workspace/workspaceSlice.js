import { createSlice } from "@reduxjs/toolkit";
import { apiThunk } from "../../app/resourceSlice.js";
import { del, get, getWorkspaceId, patch, post, setWorkspaceId } from "../../services/api.js";

export const workspaceApi = {
  create: (body) => post("/workspaces", body),
  update: (body) => patch("/workspaces/current", body),
  acceptInvite: (token) => post("/workspaces/invitations/accept", { token }),
  invite: (body) => post("/workspaces/current/invitations", body),
  cancelInvite: (id) => del(`/workspaces/current/invitations/${id}`),
  updateMember: (id, role) => patch(`/workspaces/current/members/${id}`, { role }),
  removeMember: (id) => del(`/workspaces/current/members/${id}`),
};

// Loads workspaces and keeps a valid one selected
export const fetchWorkspaces = apiThunk("workspace/fetch", async () => {
  const list = await get("/workspaces");
  const saved = list.find((w) => w.id === getWorkspaceId() && w.isActive);
  const current = saved || list.find((w) => w.isActive) || null;
  setWorkspaceId(current?.id || null);
  return { list, currentId: current?.id || null };
});
export const fetchTeam = apiThunk("workspace/team", () => get("/workspaces/current/team"));
export const fetchAudit = apiThunk("workspace/audit", () => get("/workspaces/current/audit"));

const workspaceSlice = createSlice({
  name: "workspace",
  initialState: { list: [], currentId: null, loaded: false, team: { members: [], invitations: [] }, audit: [] },
  reducers: {
    selectWorkspace: (state, action) => {
      state.currentId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        Object.assign(state, action.payload, { loaded: true });
      })
      .addCase(fetchWorkspaces.rejected, (state) => {
        state.loaded = true;
      })
      .addCase(fetchTeam.fulfilled, (state, action) => {
        state.team = action.payload;
      })
      .addCase(fetchAudit.fulfilled, (state, action) => {
        state.audit = action.payload;
      });
  },
});

export const { selectWorkspace } = workspaceSlice.actions;
export const selectCurrentWorkspace = (state) => state.workspace.list.find((w) => w.id === state.workspace.currentId) || null;
export default workspaceSlice.reducer;
