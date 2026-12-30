import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { post, refreshSession, setAccessToken } from "../../services/api.js";
import { syncPush } from "../../services/push.js";
import { prefetchApp } from "../../services/prefetch.js";

export const authApi = {
  register: (body) => post("/auth/register", body),
  resendVerification: (email) => post("/auth/resend-verification", { email }),
  forgotPassword: (email) => post("/auth/forgot-password", { email }),
  resetPassword: (body) => post("/auth/reset-password", body),
};

const startSession = async (url, body, rejectWithValue) => {
  try {
    const data = await post(url, body);
    setAccessToken(data.accessToken);
    prefetchApp("/dashboard");
    syncPush();
    return data.user;
  } catch (error) {
    return rejectWithValue({ message: error.response?.data?.message || "Cannot reach the server", code: error.response?.data?.code });
  }
};

export const restoreSession = createAsyncThunk("auth/restore", async () => (await refreshSession()).user);
export const login = createAsyncThunk("auth/login", (body, { rejectWithValue }) => startSession("/auth/login", body, rejectWithValue));
export const verifyEmail = createAsyncThunk("auth/verify", (body, { rejectWithValue }) => startSession("/auth/verify-email", body, rejectWithValue));

export const logout = createAsyncThunk("auth/logout", async (everywhere = false) => {
  try {
    await post(everywhere ? "/auth/logout-all" : "/auth/logout");
  } catch {
    // Clear the local session even if the request fails
  }
  setAccessToken(null);
});

const authSlice = createSlice({
  name: "auth",
  initialState: { user: null, ready: false },
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
    },
    clearUser: (state) => {
      state.user = null;
      state.ready = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.user = action.payload;
        state.ready = true;
      })
      .addCase(restoreSession.rejected, (state) => {
        state.user = null;
        state.ready = true;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(verifyEmail.fulfilled, (state, action) => {
        state.user = action.payload;
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
      });
  },
});

export const { setUser, clearUser } = authSlice.actions;
export default authSlice.reducer;
