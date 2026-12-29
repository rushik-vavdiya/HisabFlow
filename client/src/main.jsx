import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { store } from "./app/store.js";
import { AppRouter } from "./app/router.jsx";
import { restoreSession } from "./features/auth/authSlice.js";
import { ConfirmHost } from "./components/common/Modal.jsx";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./assets/index.css";

store.dispatch(restoreSession());

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <AppRouter />
        <ConfirmHost />
        <Toaster position="top-right" toastOptions={{
          style: { background: "var(--color-surface)", color: "var(--color-stone-900)", border: "1px solid var(--color-stone-200)", borderRadius: 12, fontSize: 13, fontWeight: 500, padding: "12px 16px", boxShadow: "var(--shadow-pop)" },
        }} />
      </BrowserRouter>
    </Provider>
  </StrictMode>
);
