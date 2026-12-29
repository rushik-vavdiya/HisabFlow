import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { getErrorMessage } from "../services/api.js";

// Wraps an API call in a thunk that reports readable errors
export const apiThunk = (type, request) =>
  createAsyncThunk(type, async (arg, { rejectWithValue }) => {
    try {
      return await request(arg);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  });

// Creates a slice holding the latest result of one or more fetch thunks
export const createResourceSlice = (name, fetchers) => {
  const thunks = {};
  const initialState = { loading: false, error: null };
  for (const [key, { request, initial = null }] of Object.entries(fetchers)) {
    thunks[key] = apiThunk(`${name}/${key}`, request);
    initialState[key] = initial;
  }

  const slice = createSlice({
    name,
    initialState,
    reducers: {},
    extraReducers: (builder) => {
      for (const [key, thunk] of Object.entries(thunks)) {
        builder
          .addCase(thunk.pending, (state) => {
            const current = state[key];
            const empty = current == null || (Array.isArray(current) && current.length === 0) || (current?.items && current.items.length === 0 && !current.total);
            state.loading = empty;
            state.error = null;
          })
          .addCase(thunk.fulfilled, (state, action) => {
            state.loading = false;
            state[key] = action.payload;
          })
          .addCase(thunk.rejected, (state, action) => {
            state.loading = false;
            state.error = action.payload;
          });
      }
    },
  });
  return { reducer: slice.reducer, thunks };
};
