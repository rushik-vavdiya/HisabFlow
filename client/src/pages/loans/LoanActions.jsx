import { useState } from "react";
import { FormModal } from "../../components/forms/FormFields.jsx";
import { PaymentForm, usePaymentFields } from "../../components/forms/PaymentForm.jsx";
import { Modal } from "../../components/common/Modal.jsx";
import { Button, Detail, Money } from "../../components/common/ui.jsx";
import { inputClass } from "../../components/forms/Field.jsx";
import { CustomScheduleEditor, customSchedulePayload } from "./CustomScheduleEditor.jsx";
import { loanApi } from "../../features/loans/loanSlice.js";
import { useLoader, useLookups } from "../../hooks/useApp.js";
import { INTEREST_METHODS, LOAN_FREQUENCIES, PARTY_TYPES } from "../../utils/constants.js";
import { formatMoney, todayInput, toRupees } from "../../utils/format.js";

export const EditLoanForm = ({ loan, onClose, onSaved }) => {
  const { liquidOptions } = useLookups();
  return (
    <FormModal open wide title="Edit loan details" onClose={onClose} success="Loan updated"
      defaults={{ ...loan, account: loan.account.id, lateFee: toRupees(loan.lateFee) }}
      fields={[
        { name: "name", label: "Loan name" },
        { name: "partyName", label: "Lender / borrower" },
        { name: "partyType", label: "Party type", type: "select", options: PARTY_TYPES },
        { name: "partyContact", label: "Contact", required: false, keepEmpty: true },
        { name: "referenceNumber", label: "Reference number", required: false, keepEmpty: true },
        { name: "account", label: "Linked account", type: "select", options: liquidOptions },
        { name: "lateFee", label: "Late fee (₹)", type: "money", allowZero: true },
        { name: "maxHolidays", label: "Maximum holidays", type: "number", min: 0, max: 24 },
        { name: "allowHoliday", label: "Allow payment holidays", type: "checkbox" },
        { name: "notes", label: "Notes", type: "textarea", required: false, keepEmpty: true, full: true },
        { name: "documentId", label: "Add document", type: "file" },
      ]}
      onSubmit={async ({ documentId, ...body }) => {
        await loanApi.update(loan.id, { ...body, ...(documentId && { documentIds: [documentId] }) });
        onSaved();
      }} />
  );
};

export const RecalculateForm = ({ loan, onClose, onSaved }) => {
  const [rows, setRows] = useState([]);
  return (
    <FormModal open wide title="Recalculate schedule" onClose={onClose} success="New schedule created" submitLabel="Recalculate"
      defaults={{ interestRate: loan.interestRate, interestMethod: loan.interestMethod, installments: loan.remainingInstallments || 1, frequency: loan.frequency, customIntervalDays: loan.customIntervalDays }}
      fields={[
        { name: "interestRate", label: "Annual interest rate (%)", type: "number", min: 0, max: 100 },
        { name: "interestMethod", label: "Interest method", type: "select", options: INTEREST_METHODS },
        { name: "installments", label: "Remaining installments", type: "number", min: 1, max: 600 },
        { name: "frequency", label: "Frequency", type: "select", options: LOAN_FREQUENCIES },
        { name: "customIntervalDays", label: "Days between installments", type: "number", min: 1, max: 3650, hidden: (v) => v.frequency !== "custom" },
        { name: "firstEmiDate", label: "Next EMI date", type: "date", required: false },
        { name: "reason", label: "Reason", required: false, full: true },
      ]}
      onSubmit={async (body) => {
        const customSchedule = body.frequency === "custom" ? customSchedulePayload(rows) : undefined;
        await loanApi.recalculate(loan.id, { ...body, customSchedule });
        onSaved();
      }}>
      {(values) => (
        <>
          {values.frequency === "custom" && <CustomScheduleEditor rows={rows} onChange={setRows} />}
          <p className="text-xs text-stone-500">Paid installments and the previous schedule version are preserved.</p>
        </>
      )}
    </FormModal>
  );
};

export const PrepayForm = ({ loan, onClose, onSaved }) => (
  <PaymentForm title="Additional principal payment" account={loan.account.id} liquidOnly onClose={onClose} onSaved={onSaved}
    extra={[{ name: "mode", label: "After prepayment", type: "select", default: "reduce_tenure", options: [{ value: "reduce_tenure", label: "Reduce tenure" }, { value: "reduce_emi", label: "Reduce EMI" }] }]}
    onPay={(body) => loanApi.prepay(loan.id, body)}>
    <p className="text-xs text-stone-500">Outstanding principal is {formatMoney(loan.remainingPrincipal)}.</p>
  </PaymentForm>
);

export const CloseLoanModal = ({ loan, onClose, onSaved }) => {
  const [date, setDate] = useState(todayInput());
  const [confirming, setConfirming] = useState(false);
  const { data: quote } = useLoader(() => loanApi.closureQuote(loan.id, date), [loan.id, date]);
  const { fields, refreshAccounts } = usePaymentFields({ account: loan.account.id, liquidOnly: true, withAmount: false });

  if (confirming && quote) {
    return (
      <FormModal open title={`Close loan for ${formatMoney(quote.total)}`} onClose={onClose} submitLabel="Close loan" success="Loan closed"
        fields={fields.filter((f) => f.name !== "date")}
        onSubmit={async (body) => {
          await loanApi.close(loan.id, { ...body, date, expectedTotal: quote.total });
          refreshAccounts();
          onSaved();
        }} />
    );
  }

  return (
    <Modal open title="Close loan early" onClose={onClose}>
      <div className="space-y-4">
        <label className="block text-xs font-medium text-stone-600">Closure date
          <input type="date" className={`${inputClass} mt-1`} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        {quote && (
          <dl className="grid grid-cols-2 gap-4 rounded-lg bg-stone-50 p-4">
            <Detail name="Principal"><Money value={quote.principal} /></Detail>
            <Detail name="Interest due"><Money value={quote.interest} /></Detail>
            <Detail name="Late fees"><Money value={quote.lateFee} /></Detail>
            <Detail name="Total"><Money value={quote.total} className="text-lg" /></Detail>
          </dl>
        )}
        <div className="flex justify-end"><Button disabled={!quote} onClick={() => setConfirming(true)}>Continue</Button></div>
      </div>
    </Modal>
  );
};
