import { useSyncExternalStore } from "react";

const listeners = new Set();
const read = (key, fallback) => localStorage.getItem(`hisabflow.${key}`) ?? fallback;

let state = {
  theme: read("theme", "system"),
  privacy: read("privacy", "false") === "true",
  collapsed: read("collapsed", "false") === "true",
};

const media = window.matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => {
  const dark = state.theme === "dark" || (state.theme === "system" && media.matches);
  document.documentElement.classList.toggle("dark", dark);
};
media.addEventListener("change", applyTheme);
applyTheme();

export const setPreference = (key, value) => {
  state = { ...state, [key]: value };
  localStorage.setItem(`hisabflow.${key}`, String(value));
  if (key === "theme") applyTheme();
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getState = () => state;

export const usePreferences = () => useSyncExternalStore(subscribe, getState);

export const toggleTheme = () => setPreference("theme", document.documentElement.classList.contains("dark") ? "light" : "dark");
