import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeftRight, Check, ChevronsUpDown, Eye, EyeOff, Lock, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Receipt, Search, Settings, Sun, TrendingDown, TrendingUp, X } from "lucide-react";

import { ADMIN_ITEM, NAV_GROUPS } from "./navigation.js";
import { NotificationBell } from "./NotificationBell.jsx";
import { CommandPalette } from "./CommandPalette.jsx";
import { logout } from "../../features/auth/authSlice.js";
import { fetchAccounts } from "../../features/accounts/accountSlice.js";
import { fetchWorkspaces, selectCurrentWorkspace, selectWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { setWorkspaceId } from "../../services/api.js";
import { fetchSubscription } from "../../features/subscriptions/subscriptionSlice.js";
import { notifyDataChanged, useCan, useDismiss, useFeature } from "../../hooks/useApp.js";
import { setPreference, toggleTheme, usePreferences } from "../../hooks/usePreferences.js";
import { FormModal } from "../forms/FormFields.jsx";
import { TransactionForm } from "../forms/TransactionForm.jsx";
import { TransferForm } from "../forms/AccountForms.jsx";
import { BillForm } from "../../pages/bills/BillForms.jsx";
import { Avatar, Button, IconButton, PageSkeleton } from "../common/ui.jsx";
import { label } from "../../utils/format.js";

export const Logo = ({ compact, light }) => (
  <div className={`flex items-center gap-2 font-serif text-lg font-semibold tracking-tight ${light ? "text-white" : "text-stone-900"}`}>
    <img src="/favicon.svg" alt="" className="size-6" /> {!compact && "HisabFlow"}
  </div>
);

const Popover = ({ trigger, children, align = "right", width = "w-60" }) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div className="relative" ref={ref}>
      {trigger({ open, toggle: () => setOpen(!open) })}
      {open && (
        <div className={`absolute z-40 mt-2 rounded-2xl border border-stone-200 bg-surface p-1.5 shadow-pop ${align === "right" ? "right-0" : "left-0"} ${width}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
};

const MenuItem = ({ icon: Icon, children, onClick, danger }) => (
  <button type="button" onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition ${danger ? "text-red-600 hover:bg-red-50" : "text-stone-700 hover:bg-stone-100"}`}>
    {Icon && <Icon className="size-4 shrink-0" />}
    {children}
  </button>
);

export const AppLayout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const can = useCan();
  const { privacy, collapsed } = usePreferences();
  const user = useSelector((state) => state.auth.user);
  const workspaces = useSelector((state) => state.workspace.list);
  const current = useSelector(selectCurrentWorkspace);
  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [quick, setQuick] = useState(null);

  const hasFeature = useFeature();
  const subscription = useSelector((state) => state.subscriptions.overview);
  const workspaceId = current?.id;
  useEffect(() => { if (workspaceId) dispatch(fetchSubscription()); }, [dispatch, workspaceId]);

  const permissions = current?.permissions;
  const groups = useMemo(() => {
    const allowed = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.permission || permissions?.includes(i.permission)) })).filter((g) => g.items.length);
    return user.role === "super_admin" ? [...allowed, { title: "Platform", items: [ADMIN_ITEM] }] : allowed;
  }, [permissions, user.role]);
  const pages = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const canRecord = can("record");
  const actions = useMemo(() => [
    ...(canRecord ? [
      { label: "Add income", icon: TrendingUp, run: () => setQuick("income") },
      { label: "Add expense", icon: TrendingDown, run: () => setQuick("expense") },
      { label: "Transfer money", icon: ArrowLeftRight, run: () => setQuick("transfer") },
      { label: "Create bill", icon: Receipt, run: () => setQuick("bill") },
    ] : []),
    { label: "Toggle dark mode", icon: Moon, run: toggleTheme },
  ], [canRecord]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearching((v) => !v); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const activePage = pages.find((p) => location.pathname === p.to || location.pathname.startsWith(`${p.to}/`));
  useEffect(() => { document.title = activePage ? `${activePage.label} · HisabFlow` : "HisabFlow"; }, [activePage]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  const switchTo = (id) => {
    setWorkspaceId(id);
    dispatch(selectWorkspace(id));
    navigate("/dashboard");
  };
  const closeQuick = () => setQuick(null);
  const quickSaved = () => { dispatch(fetchAccounts()); notifyDataChanged(); };
  const rail = collapsed && !menuOpen;

  return (
    <div className="min-h-screen lg:flex">
      {menuOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMenuOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-stone-200 bg-surface transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${rail ? "w-14" : "w-60"} ${menuOpen ? "translate-x-0" : "max-lg:invisible -translate-x-full"}`}>
        <div className={`flex h-14 shrink-0 items-center border-b border-stone-200 ${rail ? "justify-center" : "justify-between px-4"}`}>
          <Link to="/dashboard" onClick={() => setMenuOpen(false)}><Logo compact={rail} /></Link>
          <button type="button" aria-label="Close menu" className="lg:hidden" onClick={() => setMenuOpen(false)}><X className="size-5" /></button>
        </div>

        {!rail && (
          <div className="border-b border-stone-200 p-2">
            <Popover align="left" width="w-full" trigger={({ toggle }) => (
              <button type="button" onClick={toggle} aria-label="Switch workspace" className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-stone-100">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-stone-300 font-mono text-xs font-medium text-stone-700">{current?.name?.[0]?.toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-stone-900">{current?.name}</span>
                  <span className="block text-xs text-stone-500">{label(current?.type)} · {subscription ? `${subscription.subscription.plan.name} plan` : label(current?.role)}</span>
                </span>
                <ChevronsUpDown className="size-4 text-stone-400" />
              </button>
            )}>
              {(close) => (
                <>
                  <div className="max-h-64 overflow-y-auto">
                    {workspaces.filter((w) => w.isActive).map((w) => (
                      <MenuItem key={w.id} onClick={() => { close(); if (w.id !== current?.id) switchTo(w.id); }}>
                        <span className="min-w-0 flex-1 truncate">{w.name}</span>
                        {w.id === current?.id && <Check className="size-4 text-brand-600" />}
                      </MenuItem>
                    ))}
                  </div>
                  <div className="my-1 border-t border-stone-100" />
                  <MenuItem icon={Plus} onClick={() => { close(); setCreating(true); }}>New workspace</MenuItem>
                </>
              )}
            </Popover>
          </div>
        )}

        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
          {groups.map((group) => (
            <div key={group.title}>
              {!rail && <p className="eyebrow mb-1 px-2.5 text-[10px]!">{group.title}</p>}
              <div className="space-y-0.5">
                {group.items.map(({ to, label: text, icon: Icon, feature }) => (
                  <NavLink key={to} to={to} title={rail ? text : undefined} onClick={() => setMenuOpen(false)}
                    className={({ isActive }) => `relative flex h-8 items-center gap-2.5 rounded-md text-[13px] transition-colors ${rail ? "justify-center px-0" : "px-2.5"} ${isActive ? "bg-stone-100 font-medium text-stone-900 before:absolute before:inset-y-1.5 before:-left-2 before:w-0.5 before:bg-brand-600" : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"}`}>
                    <Icon className="size-4 shrink-0" strokeWidth={1.75} /> {!rail && text}
                    {!rail && feature && subscription && !hasFeature(feature) && <Lock className="ml-auto size-3 text-stone-400" aria-label="Upgrade required" />}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="hidden border-t border-stone-200 p-2 lg:block">
          <button type="button" onClick={() => setPreference("collapsed", !collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex h-8 w-full items-center gap-2.5 rounded-md text-[13px] text-stone-500 hover:bg-stone-100 ${rail ? "justify-center" : "px-2.5"}`}>
            {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> Collapse</>}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-stone-200 bg-surface px-4 sm:px-6">
          <IconButton icon={Menu} label="Open menu" className="lg:hidden" onClick={() => setMenuOpen(true)} />
          <button type="button" onClick={() => setSearching(true)} className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-stone-200 bg-stone-50 px-2.5 text-[13px] text-stone-500 transition-colors hover:border-stone-300 sm:max-w-xs">
            <Search className="size-4 shrink-0" />
            <span className="truncate">Search</span>
            <kbd className="ml-auto hidden font-mono text-[10px] text-stone-400 sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            {canRecord && (
              <Popover trigger={({ toggle }) => <Button icon={Plus} onClick={toggle} aria-label="Quick add" className="mr-2 h-8! px-2.5! sm:px-3!"><span className="hidden sm:inline">New</span></Button>}>
                {(close) => actions.slice(0, 4).map((a) => <MenuItem key={a.label} icon={a.icon} onClick={() => { close(); a.run(); }}>{a.label}</MenuItem>)}
              </Popover>
            )}
            <IconButton icon={privacy ? EyeOff : Eye} label={privacy ? "Show amounts" : "Hide amounts"} className="max-sm:hidden" onClick={() => setPreference("privacy", !privacy)} />
            <button type="button" aria-label="Toggle theme" title="Toggle theme" onClick={toggleTheme} className="inline-flex size-8 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900">
              <Moon className="size-[17px] dark:hidden" strokeWidth={1.75} /><Sun className="hidden size-[17px] dark:block" strokeWidth={1.75} />
            </button>
            {current && <NotificationBell key={current.id} />}
            <Popover trigger={({ toggle }) => (
              <button type="button" onClick={toggle} aria-label="Account menu" className="ml-2 rounded-md"><Avatar name={user.name} /></button>
            )}>
              {(close) => (
                <>
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-stone-900">{user.name}</p>
                    <p className="truncate text-xs text-stone-500">{user.email}</p>
                  </div>
                  <div className="my-1 border-t border-stone-100" />
                  <MenuItem icon={Settings} onClick={() => { close(); navigate("/settings"); }}>Settings</MenuItem>
                  <MenuItem icon={privacy ? Eye : EyeOff} onClick={() => { close(); setPreference("privacy", !privacy); }}>{privacy ? "Show amounts" : "Hide amounts"}</MenuItem>
                  <MenuItem icon={LogOut} danger onClick={() => dispatch(logout())}>Log out</MenuItem>
                </>
              )}
            </Popover>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-8 sm:py-8" key={current?.id}>
          <Suspense fallback={<PageSkeleton />}>
            <div key={location.pathname}><Outlet /></div>
          </Suspense>
        </main>
      </div>

      <CommandPalette open={searching} onClose={() => setSearching(false)} pages={pages} actions={actions} />
      {(quick === "income" || quick === "expense") && <TransactionForm open type={quick} onClose={closeQuick} onSaved={quickSaved} />}
      {quick === "transfer" && <TransferForm onClose={closeQuick} onSaved={quickSaved} />}
      {quick === "bill" && <BillForm onClose={closeQuick} onSaved={quickSaved} />}

      <FormModal open={creating} title="New workspace" onClose={() => setCreating(false)} success="Workspace created"
        fields={[
          { name: "name", label: "Workspace name", full: true },
          { name: "type", label: "Type", type: "select", default: "personal", options: [{ value: "personal", label: "Personal" }, { value: "business", label: "Business" }], full: true },
        ]}
        onSubmit={async (body) => {
          const workspace = await workspaceApi.create(body);
          setWorkspaceId(workspace.id);
          await dispatch(fetchWorkspaces());
          switchTo(workspace.id);
        }} />
    </div>
  );
};
