import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { FormModal } from "./FormFields.jsx";
import { transactionApi } from "../../features/transactions/transactionSlice.js";
import { fetchContacts, fetchRules } from "../../features/planning/planningSlice.js";
import { useFeature, useLookups } from "../../hooks/useApp.js";
import { PAYMENT_METHODS, methodFor } from "../../utils/constants.js";
import { parseTags, todayInput, toInputDate, toRupees } from "../../utils/format.js";

// Adds or corrects an income or expense
export const TransactionForm = ({ open, type, transaction, template, cardsOnly, onClose, onSaved }) => {
  const dispatch = useDispatch();
  const { accounts, categories, accountOptions, liquidOptions, cardOptions, categoryNames, refreshAccounts } = useLookups();
  const rules = useSelector((state) => state.planning.rules);
  const contacts = useSelector((state) => state.planning.contacts);
  const hasFeature = useFeature();
  const canRules = hasFeature("automation");
  const canContacts = hasFeature("invoicing");
  useEffect(() => {
    if (canRules) dispatch(fetchRules());
    if (canContacts) dispatch(fetchContacts());
  }, [dispatch, canRules, canContacts]);

  const kind = transaction?.type || template?.type || type;
  const applyRule = (text, setValue) => {
    if (transaction || !text || !canRules) return;
    const rule = rules.find((r) => r.isActive && r.kind === kind && text.toLowerCase().includes(r.keyword.toLowerCase()));
    if (!rule) return;
    setValue("category", rule.category, { shouldValidate: true });
    if (rule.tags.length) setValue("tags", rule.tags.join(", "));
  };

  const fields = [
    { name: "amount", label: "Amount (₹)", type: "money" },
    { name: "date", label: "Date", type: "date", default: todayInput() },
    { name: "account", label: "Account", type: "select", options: cardsOnly ? cardOptions : kind === "income" ? liquidOptions : accountOptions,
      onChange: (id, setValue) => setValue("paymentMethod", methodFor(accounts.find((a) => a.id === id))) },
    { name: "paymentMethod", label: "Payment method", type: "select", options: PAYMENT_METHODS, default: cardsOnly ? "credit_card" : "bank_transfer" },
    { name: "category", label: "Category", suggestions: categoryNames(kind) },
    { name: "subcategory", label: "Subcategory", required: false, keepEmpty: true,
      suggestions: (v) => categories.find((c) => c.kind === kind && c.name === v.category)?.subcategories || [] },
    { name: "source", label: kind === "income" ? "Income source" : "Paid to", required: false, keepEmpty: true, suggestions: canContacts ? contacts.map((c) => c.name) : [], onChange: applyRule },
    { name: "referenceNumber", label: "Reference number", required: false, keepEmpty: true },
    { name: "description", label: "Description", type: "textarea", required: false, keepEmpty: true, full: true, onChange: applyRule },
    { name: "tags", label: "Tags", required: false, keepEmpty: true, full: true, placeholder: "work, reimbursable", hint: "Separate tags with commas" },
    { name: "attachmentId", label: kind === "income" ? "Attachment" : "Receipt", type: "file" },
  ];
  const source = transaction || template;
  const defaults = source && {
    ...source,
    amount: toRupees(source.amount),
    date: transaction ? toInputDate(source.date) : todayInput(),
    account: source.account.id,
    tags: (source.tags || []).join(", "),
    attachmentId: "",
  };

  return (
    <FormModal open={open} wide title={transaction ? `Edit ${kind}` : `Add ${kind}`} onClose={onClose} fields={fields} defaults={defaults}
      success={transaction ? "Correction saved" : "Transaction recorded"}
      onSubmit={async (body) => {
        const payload = { ...body, tags: parseTags(body.tags) };
        if (transaction) await transactionApi.correct(transaction.id, payload);
        else await transactionApi.create({ ...payload, type: kind });
        refreshAccounts();
        onSaved();
      }}>
      {transaction && <p className="text-xs text-stone-500">Saving reverses the original entry and records a corrected one.</p>}
    </FormModal>
  );
};
