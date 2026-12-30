import { useState } from "react";
import { Avatar, Badge, Button, Card, EmptyState, Money, PageHeader, Progress, Spinner, StatCard, Tabs } from "../../components/common/ui.jsx";
import { DataTable, Pagination } from "../../components/tables/DataTable.jsx";
import { SearchInput, Select } from "../../components/forms/Field.jsx";
import { PLAN_FEATURES, priceFor, yearlyPrice } from "../../components/plans/Pricing.jsx";
import { adminApi } from "../../features/subscriptions/subscriptionSlice.js";
import { runAction, useLoader } from "../../hooks/useApp.js";
import { formatDate, formatMoney, label, toRupees } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");

const LIMITS = ["accounts", "loans", "members", "transactionsPerMonth", "bills"];

const AdminList = ({ load, columns, card, searchable }) => {
  const [query, setQuery] = useState({ page: 1, search: "" });
  const { data, reload } = useLoader(() => load(query), [query.page, query.search]);
  const act = async (action) => { if (await runAction(action, "Updated")) reload(); };
  return (
    <div>
      {searchable && <SearchInput className="mb-4 sm:max-w-sm" placeholder="Search" aria-label="Search" value={query.search} onChange={(e) => setQuery({ page: 1, search: e.target.value })} />}
      {!data ? <Spinner /> : (
        <>
          {!card ? <Card><DataTable rows={data.items} columns={columns(act)} /></Card>
            : data.items.length === 0 ? <Card><EmptyState title="Nothing found" /></Card>
            : <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">{data.items.map((item) => <div key={item.id} className="surface min-w-0 p-4">{card(item, act)}</div>)}</div>}
          <Pagination {...data} onChange={(page) => setQuery({ ...query, page })} />
        </>
      )}
    </div>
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

// Headline numbers and how workspaces are spread across plans
const Overview = ({ stats }) => {
  const total = stats.byPlan.reduce((sum, p) => sum + p.count, 0);
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Revenue" value={stats.revenue} />
        <StatCard title="Users" raw value={stats.users} hint={`${stats.activeUsers} active`} />
        <StatCard title="Workspaces" raw value={stats.workspaces} />
        <StatCard title="Subscriptions" raw value={total} />
      </div>
      <Card title="Plan spread" subtitle="Subscriptions on each plan" className="mb-5">
        <ul className="space-y-3">
          {stats.byPlan.map((p) => (
            <li key={p.plan} className="grid grid-cols-[7rem_1fr_5rem] items-center gap-3 text-[13px]">
              <span className="font-medium text-stone-800">{p.plan}</span>
              <Progress percent={total ? (p.count / total) * 100 : 0} />
              <span className="text-right text-stone-500">{p.count} · {total ? Math.round((p.count / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
};

export const AdminPage = () => {
  const [tab, setTab] = useState("users");
  const { data: stats } = useLoader(adminApi.stats, []);
  const { data: plans } = useLoader(adminApi.plans, [tab]);

  return (
    <>
      <PageHeader title="Super admin" subtitle="Platform users, workspaces and subscriptions" />
      {stats ? <Overview stats={stats} /> : <Spinner />}
      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={["users", "workspaces", "plans", "subscriptions", "messages"].map((value) => ({ value, label: label(value) }))} />
      {tab === "users" && <AdminList key="users" searchable load={adminApi.users} card={(u, act) => (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={u.name} className="size-9 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-900">{u.name}</p>
              <p className="truncate text-xs text-stone-500">{u.email}</p>
            </div>
            <Badge status={u.isActive ? "active" : "overdue"}>{u.isActive ? "Active" : "Blocked"}</Badge>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Select aria-label="Role" className="w-40" value={u.role} onChange={(e) => act(() => adminApi.updateUser(u.id, { role: e.target.value }))} options={[{ value: "user", label: "User" }, { value: "super_admin", label: "Super admin" }]} />
            <Button size="sm" variant="secondary" onClick={() => act(() => adminApi.updateUser(u.id, { isActive: !u.isActive }))}>{u.isActive ? "Block" : "Unblock"}</Button>
          </div>
        </>
      )} />}
      {tab === "workspaces" && <AdminList key="workspaces" searchable load={adminApi.workspaces} card={(w, act) => (
        <>
          <div className="flex items-center gap-3">
            <Avatar name={w.name} className="size-9 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-stone-900">{w.name}</p>
              <p className="truncate text-xs text-stone-500">{w.owner?.email}</p>
            </div>
            <Badge status={w.isActive ? "active" : "overdue"}>{w.isActive ? "Active" : "Suspended"}</Badge>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[13px] text-stone-500">Members <span className="font-semibold text-stone-900">{w.members}</span></p>
            <Button size="sm" variant="secondary" onClick={() => act(() => adminApi.updateWorkspace(w.id, !w.isActive))}>{w.isActive ? "Suspend" : "Restore"}</Button>
          </div>
        </>
      )} />}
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
