import axios from "axios";

// Access token lives only in memory; the refresh token is an httpOnly cookie
let accessToken = null;
let workspaceId = localStorage.getItem("hisabflow.workspace");
let refreshTimer = null;
let refreshPromise = null;
let handlers = { sessionEnd: () => {}, userChange: () => {} };

export const api = axios.create({ baseURL: "/api/v1", withCredentials: true });

export const setAuthHandlers = (next) => {
  handlers = next;
};

export const setWorkspaceId = (id) => {
  workspaceId = id;
  if (id) localStorage.setItem("hisabflow.workspace", id);
  else localStorage.removeItem("hisabflow.workspace");
};

export const getWorkspaceId = () => workspaceId;

const secondsLeft = (token) => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp - Date.now() / 1000;
  } catch {
    return 0;
  }
};

// Stores the access token and schedules a refresh before it expires
export const setAccessToken = (token) => {
  accessToken = token;
  clearTimeout(refreshTimer);
  if (token) refreshTimer = setTimeout(() => refreshSession().catch(() => {}), Math.max(5, secondsLeft(token) - 60) * 1000);
};

const requestRefresh = async () => {
  try {
    return await axios.post("/api/v1/auth/refresh", null, { withCredentials: true });
  } catch (error) {
    if (error.response?.data?.code !== "REFRESH_CONFLICT") throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
    return axios.post("/api/v1/auth/refresh", null, { withCredentials: true });
  }
};

// Gets a new access token once, even when several requests ask together
export const refreshSession = () => {
  if (!refreshPromise) {
    const run = async () => {
      const { data } = await requestRefresh();
      setAccessToken(data.data.accessToken);
      handlers.userChange(data.data.user);
      return data.data;
    };
    const locked = navigator.locks ? () => navigator.locks.request("hisabflow-refresh", run) : run;
    refreshPromise = locked()
      .catch((error) => {
        setAccessToken(null);
        handlers.sessionEnd();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  if (workspaceId) config.headers["X-Workspace-Id"] = workspaceId;
  // One key per write; retries after a token refresh reuse it
  if (config.method !== "get" && !config.headers["Idempotency-Key"]) {
    config.headers["Idempotency-Key"] = crypto.randomUUID();
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const code = error.response?.data?.code;
    if (error.response?.status === 401 && code === "TOKEN_EXPIRED" && !original._retried) {
      original._retried = true;
      await refreshSession();
      return api(original);
    }
    if (error.response?.status === 401 && code === "INVALID_TOKEN" && accessToken) {
      setAccessToken(null);
      handlers.sessionEnd();
    }
    throw error;
  }
);

// Small helpers that return the data part of each response
const unwrap = async (request) => (await request).data.data;
export const get = (url, params) => unwrap(api.get(url, { params }));
export const post = (url, body = {}) => unwrap(api.post(url, body));
export const put = (url, body) => unwrap(api.put(url, body));
export const patch = (url, body) => unwrap(api.patch(url, body));
export const del = (url, body) => unwrap(api.delete(url, { data: body }));

// Downloads a protected file
export const download = async (url, fileName, params) => {
  const response = await api.get(url, { params, responseType: "blob" });
  const href = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};

export const getErrorMessage = (error) =>
  error?.response?.data?.message || (typeof error === "string" ? error : error?.request ? "Cannot reach the server" : error?.message || "Something went wrong");
