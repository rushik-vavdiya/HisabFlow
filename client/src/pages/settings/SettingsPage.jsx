import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Monitor, Moon, Sun } from "lucide-react";

import { Avatar, Badge, Button, Card, PageHeader, Tabs } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { fetchRules, ruleApi } from "../../features/planning/planningSlice.js";
import { setPreference, usePreferences } from "../../hooks/usePreferences.js";
import { AppForm, FormModal } from "../../components/forms/FormFields.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { passwordField } from "../auth/fields.js";
import { clearUser, logout, setUser } from "../../features/auth/authSlice.js";
import { fetchSessions, userApi } from "../../features/users/userSlice.js";
import { fetchAudit, fetchWorkspaces, selectCurrentWorkspace, workspaceApi } from "../../features/workspace/workspaceSlice.js";
import { fetchCategories, transactionApi } from "../../features/transactions/transactionSlice.js";
import { setAccessToken } from "../../services/api.js";
import { runAction, useCan, useFeature, useLookups } from "../../hooks/useApp.js";
import { FeatureNotice } from "../../components/layout/ProtectedRoute.jsx";
import { SmsTab } from "./SmsTab.jsx";
import { formatDate, label, parseTags } from "../../utils/format.js";

const ProfileTab = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card title="Profile">
        <div className="mb-5 flex items-center gap-3">
          <Avatar name={user.name} className="size-12 text-base" />
          <div><p className="font-semibold text-stone-900">{user.name}</p><p className="text-sm text-stone-500">{user.email}</p></div>
        </div>
        <AppForm defaults={user} success="Profile updated"
          fields={[
            { name: "name", label: "Full name" },
            { name: "phone", label: "Phone", type: "tel", required: false, keepEmpty: true },
            { name: "emailNotifications", label: "Email me reminders", type: "checkbox" },
          ]}
          onSubmit={async (body) => dispatch(setUser((await userApi.updateProfile(body)).user))} />
      </Card>
      <Card title="Change password">
        <AppForm submitLabel="Change password" success="Password changed"
          fields={[{ name: "currentPassword", label: "Current password", type: "password", full: true, autoComplete: "current-password" }, passwordField("newPassword", "New password")]}
          onSubmit={async (body) => {
            const data = await userApi.changePassword(body);
            setAccessToken(data.accessToken);
            dispatch(setUser(data.user));
          }} />
      </Card>
      {user.role !== "super_admin" && (
        <Card title="Delete account" className="lg:col-span-2">
          <Button variant="danger" onClick={() => setDeleting(true)}>Delete my account</Button>
          <FormModal open={deleting} title="Delete account" onClose={() => setDeleting(false)} submitLabel="Delete permanently"
            fields={[{ name: "password", label: "Confirm password", type: "password", full: true }]}
            onSubmit={async ({ password }) => { await userApi.deleteAccount(password); setAccessToken(null); dispatch(clearUser()); }} />
        </Card>
      )}
    </div>
  );
};

const describeAgent = (agent = "") => {
  if (!agent) return "Unknown device";
  const browser = /Edg\//.test(agent) ? "Edge" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "Browser";
  const os = /Windows/.test(agent) ? "Windows" : /Android/.test(agent) ? "Android" : /iPhone|iPad/.test(agent) ? "iOS" : /Mac OS/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
};

const SessionsTab = () => {
  const dispatch = useDispatch();
  const sessions = useSelector((state) => state.users.sessions);
  useEffect(() => { dispatch(fetchSessions()); }, [dispatch]);
  return (
    <Card title="Active sessions" action={<Button size="sm" variant="danger" onClick={() => dispatch(logout(true))}>Log out everywhere</Button>}>
      <DataTable rows={sessions} columns={[
        { key: "userAgent", header: "Device", render: (s) => <span title={s.userAgent} className="font-medium">{describeAgent(s.userAgent)}</span> },
        { key: "ip", header: "IP" },
        { key: "lastUsedAt", header: "Last used", render: (s) => formatDate(s.lastUsedAt) },
        { key: "action", header: "", align: "right", render: (s) => s.isCurrent ? <Badge status="active">This device</Badge>
          : <Button size="sm" variant="ghost" onClick={async () => (await runAction(() => userApi.revokeSession(s.id), "Session ended")) && dispatch(fetchSessions())}>Log out</Button> },
      ]} />
    </Card>
  );
};

const WorkspaceTab = () => {
  const dispatch = useDispatch();
  const workspace = useSelector(selectCurrentWorkspace);
  return (
    <Card title="Workspace" className="max-w-2xl">
      <AppForm defaults={workspace} success="Workspace updated"
        fields={[
          { name: "name", label: "Workspace name" },
          { name: "type", label: "Type", type: "select", options: [{ value: "personal", label: "Personal" }, { value: "business", label: "Business" }] },
          { name: "reminderDays", label: "Remind me days before due", type: "number", min: 0, max: 30 },
        ]}
        onSubmit={async (body) => { await workspaceApi.update(body); dispatch(fetchWorkspaces()); }} />
    </Card>
  );
};

const CategoriesTab = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { categories } = useLookups();
  const [editing, setEditing] = useState(null);
  const reload = () => dispatch(fetchCategories());
  return (
    <Card title="Categories" action={can("manage") && <Button size="sm" onClick={() => setEditing({})}>Add category</Button>}>
      <DataTable rows={categories} columns={[
        { key: "name", header: "Category" },
        { key: "kind", header: "Kind", render: (c) => <Badge status={c.kind} /> },
        { key: "sub", header: "Subcategories", render: (c) => c.subcategories.join(", ") || "—" },
        { key: "actions", header: "", align: "right", render: (c) => can("manage") && (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
            {!c.isDefault && <Button size="sm" variant="ghost" onClick={async () => (await confirmAction(`Delete ${c.name}?`)) && (await runAction(() => transactionApi.deleteCategory(c.id), "Category deleted")) && reload()}>Delete</Button>}
          </div>
        ) },
      ]} />
      {editing && (
        <FormModal open title={editing.id ? "Edit category" : "Add category"} onClose={() => setEditing(null)} success="Category saved"
          defaults={{ name: editing.name, kind: editing.kind || "expense", subcategories: editing.subcategories?.join(", ") }}
          fields={[
            { name: "name", label: "Name" },
            ...(editing.id ? [] : [{ name: "kind", label: "Kind", type: "select", options: [{ value: "income", label: "Income" }, { value: "expense", label: "Expense" }] }]),
            { name: "subcategories", label: "Subcategories (comma separated)", required: false, keepEmpty: true, full: true },
          ]}
          onSubmit={async (body) => {
            const payload = { ...body, subcategories: body.subcategories.split(",").map((s) => s.trim()).filter(Boolean) };
            if (editing.id) await transactionApi.updateCategory(editing.id, payload);
            else await transactionApi.createCategory(payload);
            reload();
          }} />
      )}
    </Card>
  );
};

const AuditTab = () => {
  const dispatch = useDispatch();
  const audit = useSelector((state) => state.workspace.audit);
  useEffect(() => { dispatch(fetchAudit()); }, [dispatch]);
  return (
    <Card title="Audit log">
      <DataTable rows={audit} columns={[
        { key: "createdAt", header: "When", render: (a) => new Date(a.createdAt).toLocaleString() },
        { key: "user", header: "User", render: (a) => a.user?.name },
        { key: "action", header: "Action", render: (a) => label(a.action.replace(".", " ")) },
      ]} />
    </Card>
  );
};

const AppearanceTab = () => {
  const { theme, privacy, collapsed } = usePreferences();
  return (
    <Card title="Appearance" className="max-w-2xl">
      <p className="mb-2 text-[13px] font-medium text-stone-700">Theme</p>
      <div className="mb-6 grid grid-cols-3 gap-3">
        {[["light", Sun], ["dark", Moon], ["system", Monitor]].map(([value, Icon]) => (
          <button key={value} type="button" onClick={() => setPreference("theme", value)} aria-pressed={theme === value}
            className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-medium transition ${theme === value ? "border-brand-500 bg-brand-50 text-brand-700" : "border-stone-200 text-stone-600 hover:bg-stone-50"}`}>
            <Icon className="size-5" />{label(value)}
          </button>
        ))}
      </div>
      {[["privacy", "Hide amounts", "Mask balances when sharing your screen", privacy], ["collapsed", "Compact sidebar", "Show only icons in the sidebar", collapsed]].map(([key, name, hint, value]) => (
        <label key={key} className="flex items-center justify-between gap-4 border-t border-stone-100 py-4">
          <span><span className="block text-sm font-medium text-stone-900">{name}</span><span className="block text-xs text-stone-500">{hint}</span></span>
          <input type="checkbox" className="size-4 accent-brand-600" checked={value} onChange={(e) => setPreference(key, e.target.checked)} />
        </label>
      ))}
    </Card>
  );
};

const RulesTab = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const { categoryNames } = useLookups();
  const rules = useSelector((state) => state.planning.rules);
  const [creating, setCreating] = useState(false);
  const load = () => dispatch(fetchRules());
  useEffect(() => { dispatch(fetchRules()); }, [dispatch]);
  const act = async (action, message) => { if (await runAction(action, message)) load(); };
  return (
    <Card title="Automation rules" subtitle="Categorise transactions automatically from their description or payee"
      action={can("manage") && <Button size="sm" onClick={() => setCreating(true)}>Add rule</Button>}>
      <DataTable rows={rules} empty="No rules yet" columns={[
        { key: "keyword", header: "Contains", render: (r) => <span className="font-medium">“{r.keyword}”</span> },
        { key: "kind", header: "Kind", render: (r) => <Badge status={r.kind} /> },
        { key: "category", header: "Category" },
        { key: "tags", header: "Tags", render: (r) => r.tags.map((t) => `#${t}`).join(" ") || "—" },
        { key: "status", header: "Status", render: (r) => <Badge status={r.isActive ? "active" : "cancelled"}>{r.isActive ? "Active" : "Off"}</Badge> },
        { key: "actions", header: "", align: "right", render: (r) => can("manage") && (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant="ghost" onClick={() => act(() => ruleApi.update(r.id, { isActive: !r.isActive }), "Updated")}>{r.isActive ? "Disable" : "Enable"}</Button>
            <Button size="sm" variant="ghost" onClick={async () => (await confirmAction("Delete this rule?")) && act(() => ruleApi.remove(r.id), "Rule deleted")}>Delete</Button>
          </div>
        ) },
      ]} />
      <FormModal open={creating} title="Add automation rule" onClose={() => setCreating(false)} success="Rule created"
        fields={[
          { name: "keyword", label: "When text contains", placeholder: "swiggy" },
          { name: "kind", label: "Kind", type: "select", default: "expense", options: [{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }] },
          { name: "category", label: "Set category", suggestions: (v) => categoryNames(v.kind) },
          { name: "tags", label: "Add tags", required: false, keepEmpty: true, placeholder: "food, delivery" },
        ]}
        onSubmit={async (body) => { await ruleApi.create({ ...body, tags: parseTags(body.tags) }); load(); }} />
    </Card>
  );
};

export const SettingsPage = () => {
  const can = useCan();
  // A link can open a particular tab, as in /settings?tab=sms
  const [params] = useSearchParams();
  const [chosen, setTab] = useState(params.get("tab") || "profile");
  const tabs = [
    ["profile", "Profile", ProfileTab, true],
    ["appearance", "Appearance", AppearanceTab, true],
    ["sessions", "Security", SessionsTab, true],
    ["workspace", "Workspace", WorkspaceTab, can("workspace")],
    ["sms", "SMS", SmsTab, can("workspace")],
    ["categories", "Categories", CategoriesTab, true],
    ["rules", "Automation", RulesTab, true],
    ["audit", "Audit log", AuditTab, can("manage")],
  ].filter((t) => t[3]);
  const hasFeature = useFeature();
  const tab = tabs.some((t) => t[0] === chosen) ? chosen : "profile";
  const Active = tabs.find((t) => t[0] === tab)[2];
  const feature = { rules: "automation", audit: "audit_log" }[tab];
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile, preferences and workspace configuration" />
      <Tabs value={tab} onChange={setTab} tabs={tabs.map(([value, text]) => ({ value, label: text }))} />
      {feature && !hasFeature(feature) ? <FeatureNotice feature={feature} /> : <Active />}
    </>
  );
};
