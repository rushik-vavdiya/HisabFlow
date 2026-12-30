import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { selectCurrentWorkspace } from "../features/workspace/workspaceSlice.js";
import { fetchAccounts } from "../features/accounts/accountSlice.js";
import { fetchCategories } from "../features/transactions/transactionSlice.js";
import { formatMoney } from "../utils/money.js";

export { useLoader } from "./useLoader.js";
export { runAction } from "../utils/runAction.js";

// Returns a checker for the current workspace role's permissions
export const useCan = () => {
  const workspace = useSelector(selectCurrentWorkspace);
  return (permission) => Boolean(workspace?.permissions.includes(permission));
};

// Loads accounts and categories once per workspace
export const useLookups = () => {
  const dispatch = useDispatch();
  const accounts = useSelector((state) => state.accounts.list.items);
  const categories = useSelector((state) => state.transactions.categories);
  const workspaceId = useSelector((state) => state.workspace.currentId);

  useEffect(() => {
    if (!workspaceId) return;
    if (!accounts.length) dispatch(fetchAccounts());
    if (!categories.length) dispatch(fetchCategories());
    // Only load when the workspace changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, workspaceId]);

  const toOption = (a) => ({ value: a.id, label: `${a.name} (${formatMoney(a.type === "credit_card" ? a.availableLimit : a.balance)})` });
  return {
    accounts,
    categories,
    accountOptions: accounts.map(toOption),
    liquidOptions: accounts.filter((a) => a.type !== "credit_card").map(toOption),
    cardOptions: accounts.filter((a) => a.type === "credit_card").map(toOption),
    categoryNames: (kind) => categories.filter((c) => c.kind === kind).map((c) => c.name),
    refreshAccounts: () => dispatch(fetchAccounts()),
  };
};

// Whether the workspace plan includes a feature
export const useFeature = () => {
  const access = useSelector((state) => state.subscriptions.overview?.subscription.plan.access);
  return useCallback((feature) => Boolean(access?.includes(feature)), [access]);
};

// Reloads what a page shows after any save (see services/api.js)
export const useDataChanged = (callback) => {
  useEffect(() => {
    window.addEventListener("hisabflow:changed", callback);
    return () => window.removeEventListener("hisabflow:changed", callback);
  }, [callback]);
};

export const useDebounced = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};

// Closes a popover when clicking outside it or pressing Escape
export const useDismiss = (open, close) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && close();
    const onKey = (e) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
};
