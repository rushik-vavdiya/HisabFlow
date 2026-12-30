// Access token lives only in memory; the refresh token is an httpOnly cookie
let accessToken = null;
let workspaceId = localStorage.getItem("hisabflow.workspace");
let refreshTimer = null;
let refreshPromise = null;
let handlers = { sessionEnd: () => {}, userChange: () => {} };
const getCache = new Map();
const inflight = new Map();
let cacheGen = 0;

// The HTTP client loads on first use, so pages that only read the boot requests never need it
let clientPromise = null;
const client = () => {
  clientPromise ??= import("axios")
    .then(({ default: axios }) => createClient(axios))
    .catch((error) => { clientPromise = null; throw error; });
  return clientPromise;
};
export const preloadClient = () => { client().catch(() => {}); };

export const setAuthHandlers = (next) => {
  handlers = next;
};

export const clearApiCache = () => {
  cacheGen += 1;
  getCache.clear();
  inflight.clear();
};

export const setWorkspaceId = (id) => {
  const changed = id !== workspaceId;
  workspaceId = id;
  if (id) localStorage.setItem("hisabflow.workspace", id);
  else localStorage.removeItem("hisabflow.workspace");
  if (changed) clearApiCache();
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
  if (!token) clearApiCache();
  if (token) refreshTimer = setTimeout(() => refreshSession().catch(() => {}), Math.max(5, secondsLeft(token) - 60) * 1000);
};

const asAxios = async (pending) => {
  const result = await pending;
  if (!result.ok) {
    const error = new Error(result.body?.message || "Request failed");
    error.response = { status: result.status, data: result.body };
    throw error;
  }
  return { data: result.body };
};

const requestRefresh = async () => {
  try {
    if (window.__HF?.refresh) {
      const pending = window.__HF.refresh;
      window.__HF.refresh = null;
      return await asAxios(pending);
    }
    return await (await client()).plain.post("/api/v1/auth/refresh", null, { withCredentials: true });
  } catch (error) {
    if (error.response?.data?.code !== "REFRESH_CONFLICT") throw error;
    await new Promise((resolve) => setTimeout(resolve, 500));
    return (await client()).plain.post("/api/v1/auth/refresh", null, { withCredentials: true });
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

const createClient = (axios) => {
  const api = axios.create({ baseURL: "/api/v1", withCredentials: true });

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

  return { api, plain: axios };
};

const clone = (value) => (typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value)));
const cacheKey = (url, params) => `${workspaceId || ""}|${url}|${JSON.stringify(params || {})}`;
const ttlFor = (url) => (url.startsWith("/public/") ? 300000 : 20000);

// Small helpers that return the data part of each response
const unwrap = async (send) => (await send((await client()).api)).data.data;
export const get = (url, params) => {
  const key = cacheKey(url, params);
  const hit = getCache.get(key);
  if (hit && Date.now() - hit.t < hit.ttl) return Promise.resolve(clone(hit.data));
  if (inflight.has(key)) return inflight.get(key).then(clone);
  const gen = cacheGen;
  const request = unwrap((api) => api.get(url, { params }))
    .then((data) => {
      if (gen === cacheGen) getCache.set(key, { data, t: Date.now(), ttl: ttlFor(url) });
      inflight.delete(key);
      return data;
    })
    .catch((error) => {
      inflight.delete(key);
      throw error;
    });
  inflight.set(key, request);
  return request.then(clone);
};
// After a save, whatever is on screen reloads. Signing in, reading a notification and uploading a file change no figures.
const QUIET = /^\/(auth|public|notifications|push)\/|\/attachments$/;
const write = (url, send) => unwrap(send).finally(clearApiCache).then((data) => {
  // After the caller's own steps, so a page it is leaving does not reload
  if (!QUIET.test(url)) setTimeout(() => window.dispatchEvent(new Event("hisabflow:changed")));
  return data;
});
export const post = (url, body = {}) => write(url, (api) => api.post(url, body));
export const put = (url, body) => write(url, (api) => api.put(url, body));
export const patch = (url, body) => write(url, (api) => api.patch(url, body));
export const del = (url, body) => write(url, (api) => api.delete(url, { data: body }));

export const readBootJson = async (key) => {
  const pending = window.__HF?.[key];
  if (!pending) return null;
  window.__HF[key] = null;
  const result = await pending;
  if (!result.ok) {
    const error = new Error(result.body?.message || "Request failed");
    error.response = { status: result.status, data: result.body };
    throw error;
  }
  return result.body.data;
};

// Downloads a protected file
export const download = async (url, fileName, params) => {
  const { api } = await client();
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
