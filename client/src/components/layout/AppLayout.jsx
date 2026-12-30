import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { ArrowLeftRight, Check, ChevronDown, ChevronsUpDown, Eye, EyeOff, Handshake, Lock, House, Landmark, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, Receipt, Search, Settings, Sun, TrendingDown, TrendingUp, X } from "lucide-react";

import { ADMIN_ITEM, NAV_GROUPS } from "./navigation.js";
import { NotificationBell } from "./NotificationBell.jsx";
import { Logo } from "./Logo.jsx";
import { logout } from "../../features/auth/authSlice.js";
import { fetchAccounts } from "../../features/accounts/accountSlice.js";
import { fetchWorkspaces, selectCurrentWorkspace, selectWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { setWorkspaceId } from "../../services/api.js";
import { fetchNotifications } from "../../features/notifications/notificationSlice.js";
import { fetchSubscription } from "../../features/subscriptions/subscriptionSlice.js";
import { useCan, useDataChanged, useDismiss, useFeature } from "../../hooks/useApp.js";
import { setPreference, toggleTheme, usePreferences } from "../../hooks/usePreferences.js";
import { Avatar, Button, IconButton, PageSkeleton } from "../common/ui.jsx";
import { label } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const CommandPalette = dialog(() => import("./CommandPalette.jsx"), "CommandPalette");
const FormModal = dialog(() => import("../forms/FormFields.jsx"), "FormModal");
const TransactionForm = dialog(() => import("../forms/TransactionForm.jsx"), "TransactionForm");
const TransferForm = dialog(() => import("../forms/AccountForms.jsx"), "TransferForm");
const BillForm = dialog(() => import("../../pages/bills/BillForms.jsx"), "BillForm");
const LendingEntryForm = dialog(() => import("../../pages/lending/LendingForms.jsx"), "LendingEntryForm");

export { Logo, LogoMark } from "./Logo.jsx";

const Popover = ({ trigger, children, align = "right", width = "w-60" }) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div className="relative" ref={ref}>
      {trigger({ open, toggle: () => setOpen(!open) })}
      {open && (
        <div className={`absolute z-40 mt-2 animate-pop rounded-xl border border-stone-200 bg-surface p-1.5 text-stone-800 shadow-pop ${align === "right" ? "right-0" : "left-0"} ${width}`}>
          {children(close)}
        </div>
      )}
    </div>
  );
};

const MenuItem = ({ icon: Icon, children, onClick, danger }) => (
  <button type="button" onClick={onClick} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${danger ? "text-red-600 hover:bg-red-50" : "text-stone-700 hover:bg-stone-100"}`}>
    {Icon && <Icon className="size-4 shrink-0" />}
    {children}
  </button>
);

const linkClass = (rail) => ({ isActive }) => `group/nav relative flex h-9 items-center gap-2.5 rounded-lg text-[13px] transition-all duration-300 ${rail ? "justify-center px-0" : "px-3"} ${isActive ? "bg-stone-900 font-medium text-canvas shadow-sm" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 hover:pl-4"}`;

const NavSection = ({ group, rail, active, renderLink }) => {
  const [open, setOpen] = useState(active);
  useEffect(() => { if (active) setOpen(true); }, [active]);
  if (rail) return <div className="space-y-1">{group.items.map(renderLink)}</div>;
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center justify-between rounded-md px-3 pb-1.5 pt-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400 transition-colors hover:text-stone-700">
        {group.title}
        <ChevronDown className={`size-3.5 transition-transform duration-200 ${open ? "" : "-rotate-90"}`} />
      </button>
      <div className={`grid transition-all duration-200 ${open ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"}`}>
        <div className="min-h-0 space-y-1 overflow-hidden">{group.items.map(renderLink)}</div>
      </div>
    </div>
  );
};

const TabLink = ({ to, icon: Icon, children }) => (
  <NavLink to={to} className={({ isActive }) => `flex flex-col items-center gap-0.5 text-[11px] font-medium transition-colors ${isActive ? "text-stone-900" : "text-stone-400"}`}>
    <Icon className="size-5" /> {children}
  </NavLink>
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
  // Balances, plan usage and alerts shown around every page
  useDataChanged(useCallback(() => {
    if (!workspaceId) return;
    dispatch(fetchAccounts());
    dispatch(fetchSubscription());
    dispatch(fetchNotifications());
  }, [dispatch, workspaceId]));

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
      { label: "Lend or borrow", icon: Handshake, run: () => setQuick("lending") },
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
  const rail = collapsed && !menuOpen;

  const renderLink = ({ to, label: text, icon: Icon, feature }) => (
    <NavLink key={to} to={to} title={rail ? text : undefined} onClick={() => setMenuOpen(false)} className={linkClass(rail)}>
      <Icon className="size-[18px] shrink-0" /> {!rail && text}
      {!rail && feature && subscription && !hasFeature(feature) && <Lock className="ml-auto size-3 opacity-60" aria-label="Upgrade required" />}
    </NavLink>
  );

  return (
    <div className="min-h-screen lg:flex">
      {menuOpen && <div className="fixed inset-0 z-30 animate-fade bg-stone-950/40 backdrop-blur-[2px] lg:hidden" onClick={() => setMenuOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex shrink-0 flex-col border-r border-stone-200 bg-canvas transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${rail ? "w-16" : "w-64"} ${menuOpen ? "translate-x-0" : "max-lg:invisible -translate-x-full"}`}>
        <div className={`flex h-16 shrink-0 items-center ${rail ? "justify-center" : "justify-between px-5"}`}>
          <Link to="/dashboard" onClick={() => setMenuOpen(false)}><Logo compact={rail} /></Link>
          <button type="button" aria-label="Close menu" className="lg:hidden" onClick={() => setMenuOpen(false)}><X className="size-5" /></button>
        </div>

        {!rail && (
          <div className="px-3 pb-2">
            <Popover align="left" width="w-full" trigger={({ toggle }) => (
              <button type="button" onClick={toggle} aria-label="Switch workspace" className="flex w-full items-center gap-2.5 rounded-xl border border-stone-200 bg-surface px-2.5 py-2 text-left shadow-xs transition-all duration-300 hover:border-stone-300 hover:shadow-lift">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-display text-base font-bold text-white">{current?.name?.[0]?.toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-stone-900">{current?.name}</span>
                  <span className="block truncate text-xs text-stone-500">{label(current?.type)} · {subscription ? `${subscription.subscription.plan.name} plan` : label(current?.role)}</span>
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

        <nav className="relative flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-2">
          {groups.map((group) => (
            <NavSection key={group.title} group={group} rail={rail} renderLink={renderLink}
              active={group.title === "Overview" || group.items.includes(activePage)} />
          ))}
        </nav>
        <div className="relative hidden p-3 lg:block">
          <button type="button" onClick={() => setPreference("collapsed", !collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={`flex h-9 w-full items-center gap-2.5 rounded-lg text-[13px] text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 ${rail ? "justify-center" : "px-3"}`}>
            {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> Collapse</>}
          </button>
        </div>
      </aside>

      <div className="relative min-w-0 flex-1 max-lg:pb-24">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-stone-200 bg-canvas/80 px-4 backdrop-blur-md backdrop-saturate-150 sm:px-8">
          <IconButton icon={Menu} label="Open menu" className="lg:hidden" onClick={() => setMenuOpen(true)} />
          <button type="button" onClick={() => setSearching(true)} className="group flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-full border border-stone-200 bg-surface px-3.5 text-[13px] text-stone-500 shadow-xs transition-all duration-300 hover:border-stone-300 hover:shadow-lift sm:max-w-sm">
            <Search className="size-4 shrink-0 transition-transform duration-300 group-hover:scale-110" />
            <span className="truncate">Search pages and actions</span>
            <kbd className="ml-auto hidden rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 font-mono text-[10px] sm:block">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-2">
            {canRecord && (
              <Popover trigger={({ toggle }) => <Button icon={Plus} onClick={toggle} aria-label="Quick add" className="max-sm:hidden"><span>New</span></Button>}>
                {(close) => actions.slice(0, 5).map((a) => <MenuItem key={a.label} icon={a.icon} onClick={() => { close(); a.run(); }}>{a.label}</MenuItem>)}
              </Popover>
            )}
            <IconButton icon={privacy ? EyeOff : Eye} label={privacy ? "Show amounts" : "Hide amounts"} className="max-sm:hidden" onClick={() => setPreference("privacy", !privacy)} />
            <button type="button" aria-label="Toggle theme" title="Toggle theme" onClick={toggleTheme} className="inline-flex size-9 items-center justify-center rounded-full text-stone-600 transition-all duration-300 hover:rotate-12 hover:bg-stone-100">
              <Moon className="size-[17px] dark:hidden" /><Sun className="hidden size-[17px] dark:block" />
            </button>
            {current && <NotificationBell key={current.id} />}
            <Popover trigger={({ toggle }) => (
              <button type="button" onClick={toggle} aria-label="Account menu" className="rounded-full"><Avatar name={user.name} /></button>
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
        <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-8" key={current?.id}>
          <Suspense fallback={<PageSkeleton />}>
            <div key={location.pathname} className="page-enter"><Outlet /></div>
          </Suspense>
        </main>
      </div>

      <nav aria-label="Quick navigation" className="fixed inset-x-3 bottom-3 z-20 flex items-center justify-around rounded-2xl border border-stone-200 bg-surface/90 py-2 shadow-pop backdrop-blur-md lg:hidden">
        <TabLink to="/dashboard" icon={House}>Home</TabLink>
        <TabLink to="/transactions" icon={ArrowLeftRight}>Activity</TabLink>
        {canRecord && <button type="button" aria-label="Add expense" onClick={() => setQuick("expense")} className="flex size-11 items-center justify-center rounded-full bg-stone-900 text-canvas shadow-lift transition-transform active:scale-90"><Plus className="size-6" /></button>}
        <TabLink to="/accounts" icon={Landmark}>Accounts</TabLink>
        <button type="button" onClick={() => setMenuOpen(true)} className="flex flex-col items-center gap-0.5 text-[11px] font-semibold text-stone-500"><Menu className="size-5" /> Menu</button>
      </nav>

      {searching && <CommandPalette open={searching} onClose={() => setSearching(false)} pages={pages} actions={actions} />}
      {(quick === "income" || quick === "expense") && <TransactionForm open type={quick} onClose={closeQuick} onSaved={closeQuick} />}
      {quick === "transfer" && <TransferForm onClose={closeQuick} onSaved={closeQuick} />}
      {quick === "bill" && <BillForm onClose={closeQuick} onSaved={closeQuick} />}
      {quick === "lending" && <LendingEntryForm onClose={closeQuick} onSaved={closeQuick} />}

      {creating && <FormModal open={creating} title="New workspace" onClose={() => setCreating(false)} success="Workspace created"
        fields={[
          { name: "name", label: "Workspace name", full: true },
          { name: "type", label: "Type", type: "select", default: "personal", options: [{ value: "personal", label: "Personal" }, { value: "business", label: "Business" }], full: true },
        ]}
        onSubmit={async (body) => {
          const workspace = await workspaceApi.create(body);
          setWorkspaceId(workspace.id);
          await dispatch(fetchWorkspaces());
          switchTo(workspace.id);
        }} />}
    </div>
  );
};
