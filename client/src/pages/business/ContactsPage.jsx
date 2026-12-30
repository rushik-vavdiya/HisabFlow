import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";

import { Avatar, Badge, Button, Card, Detail, EmptyState, Money, PageHeader, Spinner, StatCard, Tabs } from "../../components/common/ui.jsx";
import { Modal, confirmAction } from "../../components/common/Modal.jsx";
import { SearchInput } from "../../components/forms/Field.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { TransactionTable } from "../../components/tables/TransactionTable.jsx";
import { contactApi, fetchContacts } from "../../features/planning/planningSlice.js";
import { runAction, useCan, useDataChanged, useLoader } from "../../hooks/useApp.js";
import { CONTACT_KINDS } from "../../utils/constants.js";
import { formatDate } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");

export const ContactForm = ({ contact, onClose, onSaved }) => (
  <FormModal open wide title={contact?.id ? "Edit contact" : "New contact"} onClose={onClose} success="Contact saved" defaults={contact}
    fields={[
      { name: "name", label: "Name" },
      { name: "kind", label: "Type", type: "select", options: CONTACT_KINDS, default: "customer" },
      { name: "email", label: "Email", type: "email", required: false, keepEmpty: true },
      { name: "phone", label: "Phone", type: "tel", required: false, keepEmpty: true },
      { name: "taxId", label: "GSTIN / Tax ID", required: false, keepEmpty: true },
      { name: "address", label: "Address", required: false, keepEmpty: true },
      { name: "notes", label: "Notes", type: "textarea", required: false, keepEmpty: true, full: true },
    ]}
    onSubmit={async (body) => onSaved(contact?.id ? await contactApi.update(contact.id, body) : await contactApi.create(body))} />
);

const ContactDetails = ({ id, onClose }) => {
  const navigate = useNavigate();
  const { data, error } = useLoader(() => contactApi.get(id), [id]);
  return (
    <Modal open wide title={data?.contact.name || "Contact"} onClose={onClose}>
      {error ? <EmptyState title={error} /> : !data ? <Spinner /> : (
        <div className="space-y-6">
          <dl className="grid grid-cols-2 gap-4 rounded-xl bg-stone-50 p-4">
            <Detail name="Type"><Badge status={data.contact.kind} /></Detail>
            <Detail name="Email">{data.contact.email || "—"}</Detail>
            <Detail name="Phone">{data.contact.phone || "—"}</Detail>
            <Detail name="Tax ID">{data.contact.taxId || "—"}</Detail>
            <Detail name="Address">{data.contact.address || "—"}</Detail>
            <Detail name="Notes">{data.contact.notes || "—"}</Detail>
          </dl>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-stone-900">Invoices</h3>
            <DataTable rows={data.invoices} empty="No invoices" onRowClick={(i) => navigate(`/invoices/${i.id}`)} columns={[
              { key: "number", header: "Invoice" },
              { key: "dueDate", header: "Due", render: (i) => formatDate(i.dueDate) },
              { key: "status", header: "Status", render: (i) => <Badge status={i.displayStatus} /> },
              { key: "total", header: "Total", align: "right", render: (i) => <Money value={i.total} /> },
            ]} />
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-stone-900">Transactions</h3>
            <TransactionTable rows={data.transactions} />
          </div>
        </div>
      )}
    </Modal>
  );
};

export const ContactsPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const [params, setParams] = useSearchParams();
  const contacts = useSelector((state) => state.planning.contacts);
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => dispatch(fetchContacts()), [dispatch]);
  useEffect(() => { load(); }, [load]);
  useDataChanged(load);

  const term = search.trim().toLowerCase();
  const rows = contacts.filter((c) => (!kind || c.kind === kind || c.kind === "both") && (!term || `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(term)));
  const sum = (key) => contacts.reduce((total, c) => total + c[key], 0);
  const selected = params.get("id");

  return (
    <>
      <PageHeader title="Contacts" subtitle="Customers and vendors with their balances">
        {can("record") && <Button icon={Plus} onClick={() => setEditing({})}>New contact</Button>}
      </PageHeader>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard title="Contacts" raw value={contacts.length} />
        <StatCard title="Receivable" value={sum("receivable")} tone="income" />
        <StatCard title="Payable" value={sum("payable")} tone="expense" />
      </div>
      <Tabs value={kind} onChange={setKind} tabs={[{ value: "", label: "All" }, { value: "customer", label: "Customers" }, { value: "vendor", label: "Vendors" }]} />
      <Card>
        <SearchInput className="mb-4 sm:max-w-xs" placeholder="Search contacts" aria-label="Search contacts" value={search} onChange={(e) => setSearch(e.target.value)} />
        <DataTable rows={rows} empty="No contacts found" onRowClick={(c) => setParams({ id: c.id })} columns={[
          { key: "name", header: "Contact", render: (c) => <div className="flex items-center gap-3"><Avatar name={c.name} /><div><p className="font-medium text-stone-900">{c.name}</p><p className="text-xs text-stone-500">{c.email || c.phone || "—"}</p></div></div> },
          { key: "kind", header: "Type", render: (c) => <Badge status={c.kind} /> },
          { key: "received", header: "Received", align: "right", render: (c) => <Money value={c.received} tone="income" /> },
          { key: "spent", header: "Paid", align: "right", render: (c) => <Money value={c.spent} tone="expense" /> },
          { key: "receivable", header: "Receivable", align: "right", render: (c) => <Money value={c.receivable} /> },
          { key: "payable", header: "Payable", align: "right", render: (c) => <Money value={c.payable} /> },
          { key: "actions", header: "", align: "right", render: (c) => can("manage") && (
            <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              <Button size="sm" variant="ghost" onClick={() => setEditing(c)}>Edit</Button>
              <Button size="sm" variant="ghost" onClick={async () => (await confirmAction(`Delete ${c.name}?`)) && (await runAction(() => contactApi.remove(c.id), "Contact deleted")) && load()}>Delete</Button>
            </div>
          ) },
        ]} />
      </Card>
      {editing && <ContactForm contact={editing} onClose={() => setEditing(null)} onSaved={load} />}
      {selected && <ContactDetails id={selected} onClose={() => setParams({})} />}
    </>
  );
};
