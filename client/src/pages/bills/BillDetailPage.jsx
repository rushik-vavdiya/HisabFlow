import { useState } from "react";
import { useParams } from "react-router-dom";
import { Badge, Button, Card, Detail, EmptyState, Money, PageHeader, Progress, Spinner } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { DataTable } from "../../components/tables/DataTable.jsx";
import { AttachmentLink } from "../../components/forms/FileUpload.jsx";
import { billApi } from "../../features/bills/billSlice.js";
import { runAction, useCan, useLoader, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, label } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const BillForm = dialog(() => import("./BillForms.jsx"), "BillForm");
const PayBillForm = dialog(() => import("./BillForms.jsx"), "PayBillForm");

export const BillDetailPage = () => {
  const { id } = useParams();
  const can = useCan();
  const [modal, setModal] = useState(null);
  const { data: bill, error, reload } = useLoader(() => billApi.get(id), [id]);
  useDataChanged(reload);
  if (error) return <EmptyState title={error} />;
  if (!bill) return <Spinner />;
  const open = ["unpaid", "partial"].includes(bill.status);

  return (
    <>
      <PageHeader back={{ to: "/bills", label: "Bills" }} title={bill.name} subtitle={label(bill.type)}>
        {open && can("manage") && <Button variant="secondary" onClick={() => setModal("edit")}>Edit</Button>}
        {open && can("manage") && bill.paidAmount === 0 && (
          <Button variant="ghost" onClick={async () => (await confirmAction("Cancel this bill?")) && (await runAction(() => billApi.cancel(id), "Bill cancelled")) && reload()}>Cancel bill</Button>
        )}
        {open && can("record") && <Button onClick={() => setModal("pay")}>Pay bill</Button>}
      </PageHeader>
      <Card className="mb-6">
        <div className="mb-5">
          <div className="mb-1.5 flex justify-between text-xs text-stone-500"><span>Paid <Money value={bill.paidAmount} /></span><span>{Math.round((bill.paidAmount / bill.amount) * 100)}%</span></div>
          <Progress percent={(bill.paidAmount / bill.amount) * 100} tone="bg-emerald-500" />
        </div>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Detail name="Status"><Badge status={bill.displayStatus} /></Detail>
          <Detail name="Due date">{formatDate(bill.dueDate)}</Detail>
          <Detail name="Amount"><Money value={bill.amount} /></Detail>
          <Detail name="Remaining"><Money value={bill.remainingAmount} tone="expense" /></Detail>
          <Detail name="Vendor">{bill.vendor || "—"}</Detail>
          <Detail name="Category">{bill.category}</Detail>
          {bill.creditCard && <Detail name="Credit card">{bill.creditCard.name}</Detail>}
          <Detail name="Attachment">{bill.attachment ? <AttachmentLink file={bill.attachment} /> : "—"}</Detail>
        </dl>
        {bill.notes && <p className="mt-4 text-sm text-stone-600">{bill.notes}</p>}
      </Card>
      <Card title="Payment history">
        <DataTable rows={bill.payments} empty="No payments yet" columns={[
          { key: "date", header: "Date", render: (p) => formatDate(p.date) },
          { key: "account", header: "Account", render: (p) => p.account?.name },
          { key: "method", header: "Method", render: (p) => label(p.paymentMethod) },
          { key: "amount", header: "Amount", align: "right", render: (p) => <Money value={p.amount} /> },
        ]} />
      </Card>
      {modal === "edit" && <BillForm bill={bill} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "pay" && <PayBillForm bill={bill} onClose={() => setModal(null)} onSaved={reload} />}
    </>
  );
};
