import { FormModal } from "./FormFields.jsx";
import { useLookups } from "../../hooks/useApp.js";
import { PAYMENT_METHODS, methodFor } from "../../utils/constants.js";
import { todayInput, toRupees } from "../../utils/format.js";

// Shared payment fields for bills, EMIs and loans
export const usePaymentFields = ({ amount, account, liquidOnly, extra = [], withAmount = true } = {}) => {
  const { accounts, accountOptions, liquidOptions, refreshAccounts } = useLookups();
  const selected = accounts.find((a) => a.id === account);
  const fields = [
    withAmount && { name: "amount", label: "Amount (₹)", type: "money", default: toRupees(amount) },
    { name: "date", label: "Payment date", type: "date", default: todayInput() },
    { name: "account", label: "Account", type: "select", options: liquidOnly ? liquidOptions : accountOptions, default: account || "",
      onChange: (id, setValue) => setValue("paymentMethod", methodFor(accounts.find((a) => a.id === id))) },
    { name: "paymentMethod", label: "Payment method", type: "select", options: PAYMENT_METHODS, default: selected ? methodFor(selected) : "bank_transfer" },
    { name: "referenceNumber", label: "Reference number", required: false },
    ...extra,
  ].filter(Boolean);
  return { fields, refreshAccounts };
};

export const PaymentForm = ({ title, amount, account, liquidOnly, extra, onPay, onClose, onSaved, children, submitLabel = "Confirm payment" }) => {
  const { fields, refreshAccounts } = usePaymentFields({ amount, account, liquidOnly, extra });
  return (
    <FormModal open title={title} onClose={onClose} fields={fields} submitLabel={submitLabel} success="Payment recorded"
      onSubmit={async (body) => { await onPay(body); refreshAccounts(); onSaved(); }}>
      {children}
    </FormModal>
  );
};
