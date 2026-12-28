import { DataTable } from "./DataTable.jsx";
import { Badge, Money } from "../common/ui.jsx";
import { formatDate } from "../../utils/format.js";

const money = (key, header) => ({ key, header, align: "right", render: (r) => <Money value={r[key]} /> });

export const ScheduleTable = ({ rows, onSelect, preview }) => (
  <DataTable rows={rows} rowKey="number" onRowClick={onSelect} columns={[
    { key: "number", header: "#" },
    { key: "dueDate", header: "Due date", render: (r) => <span className="whitespace-nowrap">{formatDate(r.dueDate)}</span> },
    money("openingPrincipal", "Opening"),
    money("emiAmount", "EMI"),
    money("principalComponent", "Principal"),
    money("interestComponent", "Interest"),
    money("closingPrincipal", "Closing"),
    ...(preview ? [] : [
      money("lateFee", "Late fee"),
      money("paidAmount", "Paid"),
      money("remainingAmount", "Remaining"),
      { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
    ]),
  ]} />
);

export const LoanPaymentTable = ({ rows, showLoan }) => (
  <DataTable rows={rows} empty="No payments yet" columns={[
    { key: "date", header: "Date", render: (p) => formatDate(p.date) },
    ...(showLoan ? [{ key: "loan", header: "Loan", render: (p) => p.loan?.name }] : []),
    { key: "kind", header: "Payment", render: (p) => (p.kind === "emi" ? `EMI #${p.installment?.number ?? ""}` : p.kind === "closure" ? "Closure" : "Prepayment") },
    { key: "account", header: "Account", render: (p) => p.account?.name },
    money("amount", "Amount"),
    money("principal", "Principal"),
    money("interest", "Interest"),
    money("lateFee", "Late fee"),
  ]} />
);
