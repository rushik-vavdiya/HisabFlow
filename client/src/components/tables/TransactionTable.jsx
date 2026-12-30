import { memo } from "react";
import { DataTable } from "./DataTable.jsx";
import { Badge, Money } from "../common/ui.jsx";
import { formatDate, typeLabel } from "../../utils/format.js";

export const toneFor = (t) => (t.classification === "income" ? "income" : t.classification === "expense" ? "expense" : "neutral");

const COLUMNS = [
  { key: "date", header: "Date", render: (t) => <span className="whitespace-nowrap font-mono text-xs text-stone-500">{formatDate(t.date)}</span> },
  { key: "description", header: "Details", render: (t) => (
    <div className="min-w-0">
      <p className={`truncate font-medium ${t.reversedBy ? "text-stone-400 line-through" : "text-stone-900"}`}>{t.description || t.category}</p>
      <p className="text-xs text-stone-500">
        {t.category}{t.subcategory && ` · ${t.subcategory}`}{t.source && ` · ${t.source}`}
        {t.tags?.length > 0 && <span className="ml-2 font-mono text-[11px] text-stone-400">{t.tags.map((tag) => `#${tag}`).join(" ")}</span>}
      </p>
    </div>
  ) },
  { key: "type", header: "Type", render: (t) => <Badge status={t.isReversal ? "cancelled" : t.type}>{t.isReversal ? "Reversal" : typeLabel(t)}</Badge> },
  { key: "account", header: "Account", render: (t) => <span className="text-stone-600">{t.account?.name}{t.toAccount && ` → ${t.toAccount.name}`}</span> },
  { key: "amount", header: "Amount", align: "right", render: (t) => <span className="font-medium">{t.direction === "in" ? "+" : "−"}<Money value={t.amount} tone={toneFor(t)} /></span> },
];

export const TransactionTable = memo(({ rows, onSelect }) => (
  <DataTable rows={rows} onRowClick={onSelect} empty="No transactions found" columns={COLUMNS} />
));
