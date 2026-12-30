import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { Download, Plus } from "lucide-react";

import { Avatar, Badge, Button, Card, EmptyState, Money, PageHeader, PageSkeleton, StatCard, Tabs } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { DataTable, Pagination } from "../../components/tables/DataTable.jsx";
import { fetchInvoices, invoiceApi } from "../../features/planning/planningSlice.js";
import { selectCurrentWorkspace } from "../../features/workspace/workspaceSlice.js";
import { runAction, useCan, useDataChanged, useDebounced, useLoader } from "../../hooks/useApp.js";
import { options } from "../../utils/constants.js";
import { formatDate, formatMoney, label } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const PaymentForm = dialog(() => import("../../components/forms/PaymentForm.jsx"), "PaymentForm");
const InvoiceEditor = dialog(() => import("./InvoiceEditor.jsx"), "InvoiceEditor");

const PayInvoiceForm = ({ invoice, onClose, onSaved }) => (
  <PaymentForm title={`Record payment for ${invoice.number}`} amount={invoice.remainingAmount} liquidOnly submitLabel="Record payment"
    onPay={(body) => invoiceApi.pay(invoice.id, body)} onClose={onClose} onSaved={onSaved}>
    <p className="text-xs text-stone-500">Remaining {formatMoney(invoice.remainingAmount)}. The payment is recorded as income.</p>
  </PaymentForm>
);

export const InvoicesPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const can = useCan();
  const list = useSelector((state) => state.planning.invoices);
  const [filters, setFilters] = useState({ status: "", page: 1 });
  const [search, setSearch] = useState("");
  const term = useDebounced(search);
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState(null);
  const load = useCallback(() => dispatch(fetchInvoices({ ...filters, search: term })), [dispatch, filters, term]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  return (
    <>
      <PageHeader title="Invoices" subtitle="Bill customers and collect what you're owed">
        {can("record") && <Button icon={Plus} onClick={() => setCreating(true)}>New invoice</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Outstanding" value={list.totals.outstanding} />
        <StatCard title="Overdue" value={list.totals.overdue} tone="expense" />
        <StatCard title="Collected" value={list.totals.collected} tone="income" />
      </div>
      <Tabs value={filters.status} onChange={(status) => setFilters({ status, page: 1 })} tabs={[{ value: "", label: "All" }, ...options(["draft", "unpaid", "partial", "overdue", "paid", "cancelled"])]} />
      <Card>
        <SearchInput className="mb-4 sm:max-w-xs" placeholder="Search number or customer" aria-label="Search invoices" value={search}
          onChange={(e) => { setSearch(e.target.value); setFilters((f) => ({ ...f, page: 1 })); }} />
        <DataTable rows={list.items} empty="No invoices found" onRowClick={(i) => navigate(`/invoices/${i.id}`)} columns={[
          { key: "number", header: "Invoice", render: (i) => <span className="font-semibold text-stone-900">{i.number}</span> },
          { key: "contact", header: "Customer", render: (i) => <div className="flex items-center gap-2.5"><Avatar name={i.contact?.name || "?"} className="size-7 text-[10px]" />{i.contact?.name}</div> },
          { key: "dueDate", header: "Due", render: (i) => <span className="whitespace-nowrap">{formatDate(i.dueDate)}</span> },
          { key: "status", header: "Status", render: (i) => <Badge status={i.displayStatus} /> },
          { key: "total", header: "Total", align: "right", render: (i) => <Money value={i.total} /> },
          { key: "remaining", header: "Balance", align: "right", render: (i) => <Money value={i.status === "cancelled" ? 0 : i.remainingAmount} className="font-semibold" /> },
          { key: "pay", header: "", align: "right", render: (i) => can("record") && ["unpaid", "partial"].includes(i.status) && (
            <Button size="sm" variant="soft" onClick={(e) => { e.stopPropagation(); setPaying(i); }}>Receive</Button>
          ) },
        ]} />
        <Pagination {...list} onChange={(page) => setFilters({ ...filters, page })} />
      </Card>
      {creating && <InvoiceEditor onClose={() => setCreating(false)} onSaved={(saved) => navigate(`/invoices/${saved.id}`)} />}
      {paying && <PayInvoiceForm invoice={paying} onClose={() => setPaying(null)} onSaved={load} />}
    </>
  );
};

export const InvoiceDetailPage = () => {
  const { id } = useParams();
  const can = useCan();
  const workspace = useSelector(selectCurrentWorkspace);
  const [modal, setModal] = useState(null);
  const { data: invoice, error, reload } = useLoader(() => invoiceApi.get(id), [id]);
  useDataChanged(reload);
  if (error) return <EmptyState title={error} />;
  if (!invoice) return <PageSkeleton />;
  const open = ["unpaid", "partial"].includes(invoice.status);
  const editable = ["draft", "unpaid"].includes(invoice.status) && invoice.paidAmount === 0;
  const c = invoice.contact || {};

  return (
    <>
      <PageHeader back={{ to: "/invoices", label: "Invoices" }} title={invoice.number} subtitle={`Issued to ${c.name}`}>
        <Badge status={invoice.displayStatus} />
        <Button variant="secondary" icon={Download} onClick={() => runAction(() => invoiceApi.pdf(invoice), "Invoice downloaded")}>PDF</Button>
        {editable && can("manage") && <Button variant="secondary" onClick={() => setModal("edit")}>Edit</Button>}
        {editable && can("manage") && <Button variant="ghost" onClick={async () => (await confirmAction("Cancel this invoice?")) && (await runAction(() => invoiceApi.cancel(id), "Invoice cancelled")) && reload()}>Cancel</Button>}
        {invoice.status === "draft" && can("record") && <Button onClick={async () => (await runAction(() => invoiceApi.issue(id), "Invoice issued")) && reload()}>Issue</Button>}
        {open && can("record") && <Button onClick={() => setModal("pay")}>Record payment</Button>}
      </PageHeader>

      <Card className="mb-6 sm:p-8!">
        <div className="flex flex-wrap justify-between gap-6 border-b border-stone-100 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">From</p>
            <p className="mt-1 text-lg font-semibold text-stone-900">{workspace?.name}</p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-stone-400">Bill to</p>
            <p className="mt-1 font-semibold text-stone-900">{c.name}</p>
            {[c.address, c.email, c.phone, c.taxId && `Tax ID ${c.taxId}`].filter(Boolean).map((line) => <p key={line} className="text-sm text-stone-500">{line}</p>)}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Balance due</p>
            <Money value={invoice.status === "cancelled" ? 0 : invoice.remainingAmount} className="mt-1 block text-3xl font-semibold tracking-tight" />
            <p className="mt-3 text-sm text-stone-500">Issued {formatDate(invoice.issueDate)}</p>
            <p className="text-sm text-stone-500">Due {formatDate(invoice.dueDate)}</p>
          </div>
        </div>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="border-b border-stone-200 text-left text-[11px] uppercase tracking-wider text-stone-500">
              <th className="py-3">Description</th><th className="py-3 text-right">Qty</th><th className="py-3 text-right">Unit price</th><th className="py-3 text-right">Amount</th>
            </tr></thead>
            <tbody>{invoice.items.map((item, i) => (
              <tr key={i} className="border-b border-stone-100">
                <td className="py-3 font-medium text-stone-800">{item.description}</td>
                <td className="py-3 text-right">{item.quantity}</td>
                <td className="py-3 text-right"><Money value={item.unitPrice} /></td>
                <td className="py-3 text-right"><Money value={item.amount} className="font-semibold" /></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <dl className="ml-auto mt-6 max-w-xs space-y-2 text-sm">
          {[["Subtotal", invoice.subtotal], ["Discount", invoice.discount], [`Tax (${invoice.taxPercent}%)`, invoice.taxAmount]].map(([name, value]) => (
            <div key={name} className="flex justify-between"><dt className="text-stone-500">{name}</dt><dd><Money value={value} /></dd></div>
          ))}
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold"><dt>Total</dt><dd><Money value={invoice.total} /></dd></div>
          <div className="flex justify-between"><dt className="text-stone-500">Paid</dt><dd><Money value={invoice.paidAmount} tone="income" /></dd></div>
        </dl>
        {invoice.notes && <p className="mt-6 whitespace-pre-line rounded-xl bg-stone-50 p-4 text-sm text-stone-600">{invoice.notes}</p>}
      </Card>

      <Card title="Payments received">
        <DataTable rows={invoice.payments} empty="No payments yet" columns={[
          { key: "date", header: "Date", render: (p) => formatDate(p.date) },
          { key: "account", header: "Account", render: (p) => p.account?.name },
          { key: "method", header: "Method", render: (p) => label(p.paymentMethod) },
          { key: "amount", header: "Amount", align: "right", render: (p) => <Money value={p.amount} tone="income" /> },
        ]} />
      </Card>
      {modal === "edit" && <InvoiceEditor invoice={invoice} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "pay" && <PayInvoiceForm invoice={invoice} onClose={() => setModal(null)} onSaved={reload} />}
    </>
  );
};
