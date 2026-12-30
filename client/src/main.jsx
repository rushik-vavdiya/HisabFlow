import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { store } from "./app/store.js";
import { AppRouter, isPublicPath, preloadPage } from "./app/router.jsx";
import { restoreSession } from "./features/auth/authSlice.js";
import { prefetchApp } from "./services/prefetch.js";
import { syncPush } from "./services/push.js";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./assets/index.css";

const Toaster = lazy(() => import("react-hot-toast").then((module) => ({ default: module.Toaster })));

const path = window.location.pathname.replace(/(.)\/+$/, "$1");
const isPublic = isPublicPath(path);

store.dispatch(restoreSession()).then((result) => {
  if (!restoreSession.fulfilled.match(result)) return;
  if (!isPublic) prefetchApp(path);
  syncPush();
});

const render = () => createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter useTransitions={false}>
        <AppRouter />
        <Suspense fallback={null}>
          <Toaster position="top-right" toastOptions={{
            style: { background: "var(--color-surface)", color: "var(--color-stone-900)", border: "1px solid var(--color-stone-200)", borderRadius: 12, fontSize: 13, fontWeight: 500, padding: "12px 16px", boxShadow: "var(--shadow-pop)" },
          }} />
        </Suspense>
      </BrowserRouter>
    </Provider>
  </StrictMode>
);

// The page code and headline fonts are already on their way (see vite.preload.js). A short wait lets the first
// paint be the finished layout; after that the usual spinner and fallback fonts take over.
const ready = [preloadPage(path)];
if (isPublic) ready.push(document.fonts.load('700 1em "Plus Jakarta Sans Variable"', "Hisab"), document.fonts.load('1em "Geist Variable"', "Hisab"));
Promise.race([Promise.all(ready), new Promise((resolve) => setTimeout(resolve, 400))]).catch(() => {}).then(render);
