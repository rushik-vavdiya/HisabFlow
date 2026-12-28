import { useState } from "react";
import { Badge, Button, Card, Money, PageHeader, Spinner, StatCard, Tabs } from "../../components/common/ui.jsx";
import { DataTable, Pagination } from "../../components/tables/DataTable.jsx";
import { FormModal } from "../../components/forms/FormFields.jsx";
import { Select, inputClass } from "../../components/forms/Field.jsx";
import { PLAN_FEATURES, priceFor, yearlyPrice } from "../../components/plans/Pricing.jsx";
import { adminApi } from "../../features/subscriptions/subscriptionSlice.js";
import { runAction, useLoader } from "../../hooks/useApp.js";
import { formatDate, formatMoney, label, toRupees } from "../../utils/format.js";

const LIMITS = ["accounts", "loans", "members", "transactionsPerMonth", "bills"];

const AdminList = ({ load, columns, searchable }) => {
  const [query, setQuery] = useState({ page: 1, search: "" });
  const { data, reload } = useLoader(() => load(query), [query.page, query.search]);
  const act = async (action) => { if (await runAction(action, "Updated")) reload(); };
  return (
    <Card>
      {searchable && <input className={`${inputClass} mb-4 sm:max-w-xs`} placeholder="Search" aria-label="Search" value={query.search} onChange={(e) => setQuery({ page: 1, search: e.target.value })} />}
      {!data ? <Spinner /> : <><DataTable rows={data.items} columns={columns(act)} /><Pagination {...data} onChange={(page) => setQuery({ ...query, page })} /></>}
    </Card>
  );
};

const PlansTab = () => {
  const { data: plans, reload } = useLoader(adminApi.plans, []);
  const [editing, setEditing] = useState(null);
  if (!plans) return <Spinner />;
  return (
    <Card title="Plans" action={<Button size="sm" onClick={() => setEditing({})}>New plan</Button>}>
      <DataTable rows={plans} columns={[
        { key: "name", header: "Plan" },
        { key: "price", header: "Monthly", render: (p) => formatMoney(p.price) },
        { key: "yearly", header: "Yearly", render: (p) => formatMoney(yearlyPrice(p)) },
        { key: "access", header: "Features", render: (p) => `${p.access?.length || 0} of ${Object.keys(PLAN_FEATURES).length}` },
        { key: "limits", header: "Limits", render: (p) => `${p.limits.accounts} accounts · ${p.limits.loans} loans · ${p.limits.members} members` },
        { key: "isActive", header: "Status", render: (p) => <Badge status={p.isActive ? "active" : "cancelled"}>{p.isActive ? "Active" : "Hidden"}</Badge> },
        { key: "edit", header: "", align: "right", render: (p) => <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Edit</Button> },
      ]} />
      {editing && (
        <FormModal open wide title={editing.id ? "Edit plan" : "New plan"} onClose={() => setEditing(null)} success="Plan saved"
          defaults={{ ...editing, ...editing.limits, price: toRupees(editing.price), yearlyPrice: toRupees(editing.yearlyPrice || 0), features: editing.features?.join(", "),
            ...Object.fromEntries(Object.keys(PLAN_FEATURES).map((key) => [`access_${key}`, Boolean(editing.access?.includes(key))])) }}
          fields={[
            ...(editing.id ? [] : [{ name: "code", label: "Code" }]),
            { name: "name", label: "Name" },
            { name: "description", label: "Description", required: false, keepEmpty: true, full: true },
            { name: "price", label: "Monthly price (₹)", type: "money", allowZero: true },
            { name: "yearlyPrice", label: "Yearly price (₹)", type: "money", allowZero: true, hint: "0 uses twelve times the monthly price" },
            ...LIMITS.map((key) => ({ name: key, label: label(key.replace(/([A-Z])/g, " $1")), type: "number", min: key === "members" ? 1 : 0 })),
            { name: "features", label: "Highlights (comma separated)", required: false, keepEmpty: true, full: true },
            ...Object.entries(PLAN_FEATURES).map(([key, text]) => ({ name: `access_${key}`, label: text, type: "checkbox" })),
            { name: "isActive", label: "Available to customers", type: "checkbox", default: true },
          ]}
          onSubmit={async (body) => {
            const limits = Object.fromEntries(LIMITS.map((key) => [key, body[key]]));
            const access = Object.keys(PLAN_FEATURES).filter((key) => body[`access_${key}`]);
            const payload = { name: body.name, description: body.description, price: body.price, yearlyPrice: body.yearlyPrice, access, isActive: body.isActive, limits, features: body.features.split(",").map((f) => f.trim()).filter(Boolean) };
            if (editing.id) await adminApi.updatePlan(editing.id, payload);
            else await adminApi.createPlan({ ...payload, code: body.code });
            reload();
          }} />
      )}
    </Card>
  );
};

export const AdminPage = () => {
  const [tab, setTab] = useState("users");
  const { data: stats } = useLoader(adminApi.stats, []);
  const { data: plans } = useLoader(adminApi.plans, [tab]);

  return (
    <>
      <PageHeader title="Super admin" subtitle="Platform users, workspaces and subscriptions" />
      {stats && (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Users" raw value={stats.users} hint={`${stats.activeUsers} active`} />
          <StatCard title="Workspaces" raw value={stats.workspaces} />
          <StatCard title="Revenue" value={stats.revenue} tone="income" />
          <StatCard title="Plans in use" raw value={<span className="text-sm">{stats.byPlan.map((p) => `${p.plan}: ${p.count}`).join(" · ")}</span>} />
        </div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={["users", "workspaces", "plans", "subscriptions", "messages"].map((value) => ({ value, label: label(value) }))} />
      {tab === "users" && <AdminList key="users" searchable load={adminApi.users} columns={(act) => [
        { key: "name", header: "User", render: (u) => <div><p className="font-medium">{u.name}</p><p className="text-xs text-stone-500">{u.email}</p></div> },
        { key: "role", header: "Role", render: (u) => <Select aria-label="Role" className="w-40" value={u.role} onChange={(e) => act(() => adminApi.updateUser(u.id, { role: e.target.value }))} options={[{ value: "user", label: "User" }, { value: "super_admin", label: "Super admin" }]} /> },
        { key: "status", header: "Status", render: (u) => <Badge status={u.isActive ? "active" : "overdue"}>{u.isActive ? "Active" : "Blocked"}</Badge> },
        { key: "toggle", header: "", align: "right", render: (u) => <Button size="sm" variant="ghost" onClick={() => act(() => adminApi.updateUser(u.id, { isActive: !u.isActive }))}>{u.isActive ? "Block" : "Unblock"}</Button> },
      ]} />}
      {tab === "workspaces" && <AdminList key="workspaces" searchable load={adminApi.workspaces} columns={(act) => [
        { key: "name", header: "Workspace" },
        { key: "owner", header: "Owner", render: (w) => w.owner?.email },
        { key: "members", header: "Members" },
        { key: "status", header: "Status", render: (w) => <Badge status={w.isActive ? "active" : "overdue"}>{w.isActive ? "Active" : "Suspended"}</Badge> },
        { key: "toggle", header: "", align: "right", render: (w) => <Button size="sm" variant="ghost" onClick={() => act(() => adminApi.updateWorkspace(w.id, !w.isActive))}>{w.isActive ? "Suspend" : "Restore"}</Button> },
      ]} />}
      {tab === "plans" && <PlansTab />}
      {tab === "messages" && <AdminList key="messages" load={adminApi.messages} columns={(act) => [
        { key: "name", header: "From", render: (m) => <div><p className="font-medium">{m.name}</p><a href={`mailto:${m.email}`} className="link text-xs">{m.email}</a></div> },
        { key: "topic", header: "Topic", render: (m) => label(m.topic) },
        { key: "message", header: "Message", render: (m) => <p className="max-w-md whitespace-pre-line">{m.message}</p> },
        { key: "createdAt", header: "Received", render: (m) => formatDate(m.createdAt) },
        { key: "status", header: "", align: "right", render: (m) => <Button size="sm" variant={m.isResolved ? "ghost" : "secondary"} onClick={() => act(() => adminApi.updateMessage(m.id, !m.isResolved))}>{m.isResolved ? "Reopen" : "Resolve"}</Button> },
      ]} />}
      {tab === "subscriptions" && <AdminList key="subscriptions" load={adminApi.subscriptions} columns={(act) => [
        { key: "workspace", header: "Workspace", render: (s) => s.workspace?.name },
        { key: "plan", header: "Plan", render: (s) => <Select aria-label="Plan" className="w-40" value={s.plan?.code} onChange={(e) => act(() => adminApi.updateSubscription(s.id, { planCode: e.target.value }))} options={(plans || []).map((p) => ({ value: p.code, label: p.name }))} /> },
        { key: "cycle", header: "Cycle", render: (s) => <Select aria-label="Billing cycle" className="w-32" disabled={!s.plan?.price} value={s.billingCycle || "monthly"} onChange={(e) => act(() => adminApi.updateSubscription(s.id, { billingCycle: e.target.value }))} options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} /> },
        { key: "price", header: "Price", render: (s) => <Money value={s.plan ? priceFor(s.plan, s.billingCycle) : 0} /> },
        { key: "end", header: "Period end", render: (s) => formatDate(s.currentPeriodEnd) },
        { key: "status", header: "Status", render: (s) => <Select aria-label="Status" className="w-36" value={s.status} onChange={(e) => act(() => adminApi.updateSubscription(s.id, { status: e.target.value }))} options={["active", "cancelled", "expired"].map((v) => ({ value: v, label: label(v) }))} /> },
      ]} />}
    </>
  );
};
