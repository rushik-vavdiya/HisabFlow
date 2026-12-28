import { useState } from "react";
import { Modal } from "../../components/common/Modal.jsx";
import { Button, Detail, EmptyState, Money, Spinner } from "../../components/common/ui.jsx";
import { AppForm } from "../../components/forms/FormFields.jsx";
import { usePaymentFields } from "../../components/forms/PaymentForm.jsx";
import { LoanPaymentTable } from "../../components/tables/ScheduleTable.jsx";
import { emiApi } from "../../features/emi/emiSlice.js";
import { useCan, useLoader } from "../../hooks/useApp.js";
import { formatDate, formatMoney, toPaise } from "../../utils/format.js";

const EmiPaymentBody = ({ installment, payments, onClose, onSaved }) => {
  const can = useCan();
  const [feeMode, setFeeMode] = useState(false);
  const loan = installment.loan;
  const { fields, refreshAccounts } = usePaymentFields({ amount: installment.remainingAmount, account: loan.account, liquidOnly: true });
  const payable = installment.isCurrent && ["pending", "partial", "overdue"].includes(installment.status);
  const done = () => { refreshAccounts(); onSaved(); onClose(); };

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-4 rounded-lg bg-stone-50 p-4 sm:grid-cols-3">
        <Detail name="Loan">{loan.name}</Detail>
        <Detail name="Due date">{formatDate(installment.dueDate)}</Detail>
        <Detail name="Amount due"><Money value={installment.remainingAmount} /></Detail>
        <Detail name="Principal left"><Money value={installment.principalComponent - installment.paidPrincipal} /></Detail>
        <Detail name="Interest left"><Money value={installment.interestComponent - installment.paidInterest} /></Detail>
        <Detail name="Late fee left"><Money value={installment.lateFee - installment.paidLateFee} /></Detail>
      </dl>
      {payments.length > 0 && <LoanPaymentTable rows={payments} />}

      {payable && feeMode && (
        <AppForm fields={[{ name: "amount", label: "Late fee (₹)", type: "money" }]} submitLabel="Add late fee" success="Late fee added"
          onCancel={() => setFeeMode(false)} onSubmit={async ({ amount }) => { await emiApi.lateFee(installment.id, amount); done(); }} />
      )}
      {payable && !feeMode && can("record") && (
        <AppForm fields={fields} submitLabel={loan.type === "lent" ? "Record collection" : "Confirm payment"} success="EMI payment recorded" onCancel={onClose}
          onSubmit={async (body) => {
            if (body.amount > installment.remainingAmount) throw new Error("Amount is more than the amount due");
            if (body.amount < installment.remainingAmount) await emiApi.payPartial(installment.id, body);
            else await emiApi.pay(installment.id, body);
            done();
          }}>
          {(values) => {
            const amount = toPaise(values.amount);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <span>{amount > 0 && amount < installment.remainingAmount ? `Partial payment. ${formatMoney(installment.remainingAmount - amount)} will remain.` : "Full payment settles this installment."}</span>
                {can("manage") && <Button size="sm" variant="ghost" onClick={() => setFeeMode(true)}>Add late fee</Button>}
              </div>
            );
          }}
        </AppForm>
      )}
    </div>
  );
};

export const EmiPaymentModal = ({ id, onClose, onSaved }) => {
  const { data, error } = useLoader(() => emiApi.get(id), [id]);
  return (
    <Modal open wide title={data ? `EMI #${data.installment.number}` : "EMI"} onClose={onClose}>
      {error ? <EmptyState title={error} /> : !data ? <Spinner /> : <EmiPaymentBody {...data} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  );
};
