import { FormModal } from "../../components/forms/FormFields.jsx";
import { PaymentForm } from "../../components/forms/PaymentForm.jsx";
import { billApi } from "../../features/bills/billSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { BILL_TYPES } from "../../utils/constants.js";
import { formatMoney, todayInput, toInputDate, toRupees } from "../../utils/format.js";

export const BillForm = ({ bill, onClose, onSaved }) => {
  const { cardOptions, categoryNames } = useLookups();
  const fields = [
    { name: "name", label: "Bill name" },
    !bill && { name: "type", label: "Bill type", type: "select", options: BILL_TYPES, default: "electricity" },
    !bill && { name: "creditCard", label: "Credit card", type: "select", options: cardOptions, hidden: (v) => v.type !== "credit_card", full: true },
    { name: "amount", label: "Amount (₹)", type: "money" },
    { name: "dueDate", label: "Due date", type: "date", default: todayInput() },
    { name: "vendor", label: "Vendor", required: false, keepEmpty: true },
    { name: "category", label: "Category", required: false, suggestions: categoryNames("expense"), placeholder: "Automatic" },
    { name: "notes", label: "Notes", type: "textarea", required: false, keepEmpty: true, full: true },
    { name: "attachmentId", label: "Bill PDF or image", type: "file" },
  ].filter(Boolean);

  return (
    <FormModal open wide title={bill ? "Edit bill" : "Create bill"} onClose={onClose} fields={fields} success="Bill saved"
      defaults={bill && { name: bill.name, amount: toRupees(bill.amount), dueDate: toInputDate(bill.dueDate), vendor: bill.vendor, category: bill.category, notes: bill.notes }}
      onSubmit={async (body) => {
        if (bill) await billApi.update(bill.id, body);
        else await billApi.create(body);
        onSaved();
      }} />
  );
};

export const PayBillForm = ({ bill, onClose, onSaved }) => (
  <PaymentForm title={`Pay ${bill.name}`} amount={bill.remainingAmount} liquidOnly={bill.type === "credit_card"}
    onPay={(body) => billApi.pay(bill.id, body)} onClose={onClose} onSaved={onSaved}>
    <p className="text-xs text-stone-500">Remaining {formatMoney(bill.remainingAmount)}. Pay less to record a partial payment.</p>
  </PaymentForm>
);
