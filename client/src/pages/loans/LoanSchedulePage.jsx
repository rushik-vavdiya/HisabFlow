import { useState } from "react";
import { useParams } from "react-router-dom";
import { Card, EmptyState, PageHeader, Spinner } from "../../components/common/ui.jsx";
import { Select } from "../../components/forms/Field.jsx";
import { ScheduleTable } from "../../components/tables/ScheduleTable.jsx";
import { loanApi } from "../../features/loans/loanSlice.js";
import { useLoader, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatMoney } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const EmiPaymentModal = dialog(() => import("../emi/EmiPaymentModal.jsx"), "EmiPaymentModal");

export const LoanSchedulePage = () => {
  const { id } = useParams();
  const [version, setVersion] = useState("");
  const [emiId, setEmiId] = useState(null);
  const { data, error, reload } = useLoader(() => loanApi.schedule(id, version), [id, version]);
  useDataChanged(reload);
  if (error) return <EmptyState title={error} />;
  if (!data) return <Spinner />;

  return (
    <>
      <PageHeader back={{ to: `/loans/${id}`, label: "Back to loan" }} title={`${data.loan.name} schedule`}>
        <Select aria-label="Schedule version" className="w-auto!" value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Current schedule"
          options={data.versions.map((v) => ({ value: v.version, label: `Version ${v.version}: ${v.reason}` }))} />
      </PageHeader>
      <Card className="mb-6" title="Schedule versions">
        <ul className="space-y-1 text-sm text-stone-600">
          {data.versions.map((v) => <li key={v.version}>v{v.version} · {v.reason} · {formatDate(v.createdAt)} · {v.interestRate}% · {v.installments} × {formatMoney(v.emiAmount)}</li>)}
        </ul>
      </Card>
      <Card><ScheduleTable rows={data.installments} onSelect={(i) => setEmiId(i.id)} /></Card>
      {emiId && <EmiPaymentModal id={emiId} onClose={() => setEmiId(null)} onSaved={reload} />}
    </>
  );
};
