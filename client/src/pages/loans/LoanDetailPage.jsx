import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, Card, Detail, EmptyState, Money, PageHeader, Progress, Spinner, StatCard } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { AreaSeries, COLORS } from "../../components/charts/Charts.jsx";
import { LoanPaymentTable, ScheduleTable } from "../../components/tables/ScheduleTable.jsx";
import { AttachmentLink } from "../../components/forms/FileUpload.jsx";
import { loanApi } from "../../features/loans/loanSlice.js";
import { runAction, useCan, useLoader, useDataChanged } from "../../hooks/useApp.js";
import { formatDate, formatShortDate, label, toInputDate } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const EmiPaymentModal = dialog(() => import("../emi/EmiPaymentModal.jsx"), "EmiPaymentModal");
const CloseLoanModal = dialog(() => import("./LoanActions.jsx"), "CloseLoanModal");
const EditLoanForm = dialog(() => import("./LoanActions.jsx"), "EditLoanForm");
const PrepayForm = dialog(() => import("./LoanActions.jsx"), "PrepayForm");
const RecalculateForm = dialog(() => import("./LoanActions.jsx"), "RecalculateForm");

const ACTIONS = { edit: EditLoanForm, recalculate: RecalculateForm, prepay: PrepayForm, close: CloseLoanModal };

export const LoanDetailPage = () => {
  const { id } = useParams();
  const can = useCan();
  const [action, setAction] = useState(null);
  const [emiId, setEmiId] = useState(null);
  const { data, error, reload } = useLoader(async () => {
    const [loan, schedule, history] = await Promise.all([loanApi.get(id), loanApi.schedule(id), loanApi.history(id)]);
  useDataChanged(reload);
    return { loan, schedule, history };
  }, [id]);

  if (error) return <EmptyState title={error} />;
  if (!data) return <Spinner />;
  const { loan, schedule, history } = data;
  const active = loan.status === "active";
  const lent = loan.type === "lent";
  const upcoming = schedule.installments.filter((i) => ["pending", "partial", "overdue"].includes(i.status)).slice(0, 6);
  const ActionModal = ACTIONS[action];

  return (
    <>
      <PageHeader back={{ to: "/loans", label: "Loans" }} title={loan.name} subtitle={`${loan.partyName} · ${label(loan.partyType)}`}>
        <Badge status={loan.type} /><Badge status={loan.overdueCount ? "overdue" : loan.status} />
        {can("manage") && <Button variant="secondary" onClick={() => setAction("edit")}>Edit</Button>}
        {active && can("manage") && <>
          <Button variant="secondary" onClick={() => setAction("recalculate")}>Recalculate</Button>
          <Button variant="secondary" onClick={() => setAction("prepay")}>Prepay</Button>
          {loan.allowHoliday && loan.holidaysUsed < loan.maxHolidays && (
            <Button variant="secondary" onClick={async () => (await confirmAction("Skip the next installment?", { variant: "primary" })) && (await runAction(() => loanApi.holiday(id), "Payment holiday applied")) && reload()}>Holiday</Button>
          )}
          <Button variant="danger" onClick={() => setAction("close")}>Close loan</Button>
        </>}
      </PageHeader>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Original principal" value={loan.principal} />
        <StatCard title="Remaining principal" value={loan.remainingPrincipal} tone={lent ? "income" : "expense"} />
        <StatCard title="EMI" value={loan.emiAmount} hint={label(loan.frequency)} />
        <StatCard title={lent ? "Amount received" : "Total paid"} value={loan.totalPaid} />
      </div>

      <Card className="mb-6">
        <div className="mb-5"><Progress percent={loan.progress} /><p className="mt-1 text-xs text-stone-500">{loan.progress}% of principal repaid</p></div>
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Detail name="Interest">{loan.interestRate}% · {label(loan.interestMethod)}</Detail>
          <Detail name="Duration">{loan.installments} installments</Detail>
          <Detail name="Start date">{formatDate(loan.startDate)}</Detail>
          <Detail name="End date">{formatDate(loan.endDate)}</Detail>
          <Detail name="First EMI">{formatDate(loan.firstEmiDate)}</Detail>
          <Detail name="Next payment">{formatDate(loan.nextPaymentDate)}</Detail>
          <Detail name={lent ? "Interest received" : "Interest paid"}><Money value={loan.interestPaid} /></Detail>
          <Detail name="Total interest estimate"><Money value={loan.totalInterest} /></Detail>
          <Detail name="Linked account">{loan.account?.name}</Detail>
          <Detail name="Reference">{loan.referenceNumber || "—"}</Detail>
          <Detail name="Contact">{loan.partyContact || "—"}</Detail>
          <Detail name="Late fee"><Money value={loan.lateFee} /></Detail>
          {loan.allowHoliday && <Detail name="Holidays used">{loan.holidaysUsed} / {loan.maxHolidays}</Detail>}
        </dl>
        {loan.notes && <p className="mt-4 text-sm text-stone-600">{loan.notes}</p>}
        {loan.documents.length > 0 && <div className="mt-4 flex flex-wrap gap-3">{loan.documents.map((d) => <AttachmentLink key={d.fileName} file={d} />)}</div>}
      </Card>

      <Card title="Amortisation" subtitle="Remaining principal over the schedule" className="mb-6">
        <AreaSeries height={220} data={schedule.installments.map((i) => ({ date: toInputDate(i.dueDate), balance: i.closingPrincipal }))} xKey="date" formatX={formatShortDate}
          series={[{ key: "balance", name: "Principal remaining", color: COLORS.accent }]} />
      </Card>

      <Card title="Upcoming installments" className="mb-6" action={<Link to={`/loans/${id}/schedule`} className="link text-sm">Full schedule</Link>}>
        <ScheduleTable rows={upcoming} onSelect={(i) => setEmiId(i.id)} />
      </Card>

      <Card title="Payment history"><LoanPaymentTable rows={history.payments} /></Card>

      {ActionModal && <ActionModal loan={loan} onClose={() => setAction(null)} onSaved={reload} />}
      {emiId && <EmiPaymentModal id={emiId} onClose={() => setEmiId(null)} onSaved={reload} />}
    </>
  );
};
