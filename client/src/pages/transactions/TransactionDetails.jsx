import { useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Pencil, Undo2 } from "lucide-react";

import { Modal } from "../../components/common/Modal.jsx";
import { Badge, Button, Detail, EmptyState, Money, Spinner } from "../../components/common/ui.jsx";
import { AttachmentLink } from "../../components/forms/FileUpload.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { TransactionForm } from "../../components/forms/TransactionForm.jsx";
import { toneFor } from "../../components/tables/TransactionTable.jsx";
import { transactionApi } from "../../features/transactions/transactionSlice.js";
import { useCan, useLoader, useLookups } from "../../hooks/useApp.js";
import { formatDate, label } from "../../utils/format.js";

export const TransactionDetails = ({ id, onClose, onChanged }) => {
  const can = useCan();
  const { refreshAccounts } = useLookups();
  const [mode, setMode] = useState("view");
  const { data: t, error } = useLoader(() => transactionApi.get(id), [id]);

  if (mode === "edit") return <TransactionForm open transaction={t} onClose={onClose} onSaved={onChanged} />;
  if (mode === "copy") return <TransactionForm open template={t} onClose={onClose} onSaved={onChanged} />;
  const manual = t && ["income", "expense"].includes(t.type);

  return (
    <Modal open title={mode === "reverse" ? "Reverse transaction" : "Transaction details"} onClose={onClose}>
      {error ? <EmptyState title={error} /> : !t ? <Spinner /> : mode === "reverse" ? (
        <AppForm submitLabel="Reverse" success="Transaction reversed" onCancel={() => setMode("view")}
          fields={[{ name: "reason", label: "Reason", required: false, keepEmpty: true, full: true }]}
          onSubmit={async ({ reason }) => {
            await transactionApi.reverse(id, reason);
            refreshAccounts();
            onChanged();
            onClose();
          }}>
          <p className="text-xs text-stone-500">An opposite entry is posted to cancel this transaction. The original stays in the ledger.</p>
        </AppForm>
      ) : (
        <div className="space-y-5">
          <div className="border-b border-stone-200 pb-4">
            <Badge status={t.isReversal ? "cancelled" : t.type}>{t.isReversal ? "Reversal" : label(t.type)}</Badge>
            <Money value={t.amount} tone={toneFor(t)} className="mt-1 block font-serif text-3xl font-semibold tracking-tight" />
            {t.description && <p className="mt-1 text-sm text-stone-500">{t.description}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-4">
            <Detail name="Classification">{label(t.classification)}</Detail>
            <Detail name="Date">{formatDate(t.date)}</Detail>
            <Detail name="Account">{t.account?.name}{t.toAccount && ` → ${t.toAccount.name}`}</Detail>
            <Detail name="Category">{t.category}{t.subcategory && ` / ${t.subcategory}`}</Detail>
            <Detail name="Payment method">{label(t.paymentMethod)}</Detail>
            <Detail name="Source / payee">{t.source || "—"}</Detail>
            <Detail name="Reference">{t.referenceNumber || "—"}</Detail>
            <Detail name="Created by">{t.createdBy?.name}</Detail>
            <Detail name="Status">{t.isReversal ? "Reversal entry" : t.reversedBy ? "Reversed" : "Posted"}</Detail>
          </dl>
          {t.tags?.length > 0 && <div className="flex flex-wrap gap-1.5">{t.tags.map((tag) => <span key={tag} className="rounded-md border border-stone-200 px-2 py-0.5 font-mono text-xs text-stone-600">#{tag}</span>)}</div>}
          <AttachmentLink file={t.attachment} />
          <div className="flex flex-wrap gap-3 text-sm">
            {t.loan && <Link className="link" to={`/loans/${t.loan}`}>View loan</Link>}
            {t.bill && <Link className="link" to={`/bills/${t.bill}`}>View bill</Link>}
            {t.invoice && <Link className="link" to={`/invoices/${t.invoice}`}>View invoice</Link>}
            {t.goal && <Link className="link" to="/goals">View goals</Link>}
          </div>
          {(t.editable || manual) && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-stone-100 pt-4">
              {manual && can("record") && <Button variant="secondary" icon={Copy} onClick={() => setMode("copy")}>Duplicate</Button>}
              {t.editable && can("manage") && <Button variant="danger" icon={Undo2} onClick={() => setMode("reverse")}>Reverse</Button>}
              {t.editable && can("manage") && manual && <Button icon={Pencil} onClick={() => setMode("edit")}>Edit</Button>}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};
