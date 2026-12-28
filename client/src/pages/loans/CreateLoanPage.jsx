import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Button, Card, PageHeader, StatCard } from "../../components/common/ui.jsx";
import { FormFields, toPayload, useAppForm } from "../../components/forms/FormFields.jsx";
import { FileUpload } from "../../components/forms/FileUpload.jsx";
import { ScheduleTable } from "../../components/tables/ScheduleTable.jsx";
import { CustomScheduleEditor, customSchedulePayload } from "./CustomScheduleEditor.jsx";
import { loanApi } from "../../features/loans/loanSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { getErrorMessage } from "../../services/api.js";
import { INTEREST_METHODS, LOAN_FREQUENCIES, PARTY_TYPES } from "../../utils/constants.js";
import { formatDate, todayInput } from "../../utils/format.js";

const TERM_KEYS = ["principal", "interestRate", "interestMethod", "startDate", "firstEmiDate", "installments", "frequency", "customIntervalDays"];

export const CreateLoanPage = () => {
  const navigate = useNavigate();
  const { liquidOptions, refreshAccounts } = useLookups();
  const [preview, setPreview] = useState(null);
  const [customRows, setCustomRows] = useState([]);
  const [documents, setDocuments] = useState([]);

  const detailFields = [
    { name: "type", label: "Loan type", type: "select", default: "borrowed", options: [{ value: "borrowed", label: "Borrowed (I owe)" }, { value: "lent", label: "Lent (owed to me)" }] },
    { name: "name", label: "Loan name" },
    { name: "partyName", label: "Lender / borrower" },
    { name: "partyType", label: "Party type", type: "select", options: PARTY_TYPES, default: "bank" },
    { name: "partyContact", label: "Contact", required: false },
    { name: "referenceNumber", label: "Reference number", required: false },
    { name: "account", label: "Linked account", type: "select", options: liquidOptions },
    { name: "lateFee", label: "Late fee per missed EMI (₹)", type: "money", allowZero: true, default: "0" },
    { name: "recordDisbursement", label: "Record disbursement in the linked account", type: "checkbox", default: true },
    { name: "allowHoliday", label: "Allow payment holidays", type: "checkbox" },
    { name: "maxHolidays", label: "Maximum holidays", type: "number", min: 1, max: 24, default: 1, hidden: (v) => !v.allowHoliday },
    { name: "notes", label: "Notes", type: "textarea", required: false, full: true },
  ];
  const termFields = [
    { name: "principal", label: "Principal (₹)", type: "money" },
    { name: "interestMethod", label: "Interest method", type: "select", options: INTEREST_METHODS, default: "reducing" },
    { name: "interestRate", label: "Annual interest rate (%)", type: "number", min: 0, max: 100, default: 10, hidden: (v) => v.interestMethod === "interest_free" },
    { name: "frequency", label: "Installment frequency", type: "select", options: LOAN_FREQUENCIES, default: "monthly" },
    { name: "customIntervalDays", label: "Days between installments", type: "number", min: 1, max: 3650, default: 30, hidden: (v) => v.frequency !== "custom" },
    { name: "installments", label: "Number of installments", type: "number", min: 1, max: 600, default: 12 },
    { name: "startDate", label: "Start date", type: "date", default: todayInput() },
    { name: "firstEmiDate", label: "First EMI date", type: "date", required: false, hint: "Leave empty for one period after start" },
  ];
  const fields = [...detailFields, ...termFields];
  const form = useAppForm(fields);
  const frequency = form.watch("frequency");

  const buildBody = (values) => {
    const body = toPayload(fields, values);
    if (body.frequency === "custom") body.customSchedule = customSchedulePayload(customRows);
    return body;
  };

  const showPreview = async () => {
    if (!(await form.trigger(TERM_KEYS))) return;
    try {
      setPreview(await loanApi.preview(buildBody(form.getValues())));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const loan = await loanApi.create({ ...buildBody(values), documentIds: documents });
      toast.success("Loan created");
      refreshAccounts();
      navigate(`/loans/${loan.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  });

  return (
    <>
      <PageHeader back={{ to: "/loans", label: "Loans" }} title="New loan" subtitle="Preview the EMI schedule before you create the loan" />
      <form onSubmit={submit} className="space-y-6" noValidate>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Loan details">
            <FormFields form={form} fields={detailFields} />
            <FileUpload key={documents.length} className="mt-4" label={`Loan documents (${documents.length} added)`} onUploaded={(id) => setDocuments([...documents, id])} />
          </Card>
          <Card title="Repayment terms">
            <FormFields form={form} fields={termFields} />
            {frequency === "custom" && <div className="mt-4"><CustomScheduleEditor rows={customRows} onChange={setCustomRows} /></div>}
          </Card>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={showPreview}>Preview schedule</Button>
          <Button type="submit" loading={form.formState.isSubmitting}>Create loan</Button>
        </div>
      </form>

      {preview && (
        <div className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <StatCard title="EMI" value={preview.emiAmount} />
            <StatCard title="Total interest" value={preview.totalInterest} />
            <StatCard title="Total payable" value={preview.totalPayable} />
            <StatCard title="Ends" raw value={formatDate(preview.endDate)} />
          </div>
          <Card title="Schedule preview"><ScheduleTable rows={preview.installments} preview /></Card>
        </div>
      )}
    </>
  );
};
