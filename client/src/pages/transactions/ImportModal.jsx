import { useState } from "react";
import { Download, FileUp } from "lucide-react";

import toast from "react-hot-toast";
import { Modal } from "../../components/common/Modal.jsx";
import { Button, Money } from "../../components/common/ui.jsx";
import { Field, Select } from "../../components/forms/Field.jsx";
import { transactionApi } from "../../features/transactions/transactionSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { getErrorMessage } from "../../services/api.js";
import { formatDate, toPaise } from "../../utils/format.js";

// Minimal RFC 4180 CSV parser
export const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && input[i + 1] === "\n") i += 1;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
};

const normaliseDate = (value = "") => {
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
};

const toRows = (text) => {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error("The file is empty");
  const cols = header.map((h) => h.trim().toLowerCase());
  const at = (r, name) => (r[cols.indexOf(name)] || "").trim();
  if (!cols.includes("date") || !cols.includes("amount")) throw new Error("CSV needs date and amount columns");
  return body.map((r, i) => {
    const date = normaliseDate(at(r, "date"));
    const raw = at(r, "amount").replace(/[₹,\s]/g, "");
    const negative = raw.startsWith("-");
    const amount = toPaise(raw.replace(/^[-+]/, ""));
    const declared = at(r, "type").toLowerCase();
    const type = ["income", "expense"].includes(declared) ? declared : negative ? "expense" : "income";
    if (!date) throw new Error(`Row ${i + 2}: use YYYY-MM-DD or DD/MM/YYYY for the date`);
    if (!(amount > 0)) throw new Error(`Row ${i + 2}: invalid amount`);
    return { date, type, amount, description: at(r, "description"), category: at(r, "category"), source: at(r, "source"), referenceNumber: at(r, "reference") };
  });
};

const downloadTemplate = () => {
  const csv = "date,type,amount,description,category,source,reference\n2026-01-05,expense,450.00,Groceries,Food,Market,\n2026-01-01,income,50000,Salary,Salary,Employer,\n";
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = "hisabflow-import-template.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

export const ImportModal = ({ onClose, onSaved }) => {
  const { accountOptions, refreshAccounts } = useLookups();
  const [account, setAccount] = useState("");
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const readFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = toRows(await file.text());
      if (!parsed.length) throw new Error("No rows found");
      if (parsed.length > 300) throw new Error("Import up to 300 rows at a time");
      setRows(parsed);
    } catch (error) {
      setRows([]);
      toast.error(error.message);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const result = await transactionApi.importRows({ account, rows });
      toast.success(`${result.imported} imported${result.skipped ? `, ${result.skipped} duplicates skipped` : ""}`);
      refreshAccounts();
      onSaved();
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open wide title="Import transactions" onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Import into account" className="min-w-56 flex-1">
            <Select options={accountOptions} placeholder="Select account" value={account} onChange={(e) => setAccount(e.target.value)} />
          </Field>
          <Button variant="secondary" icon={Download} onClick={downloadTemplate}>Template</Button>
        </div>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-8 text-center transition hover:border-brand-400 hover:bg-stone-100">
          <FileUp className="size-7 text-brand-600" />
          <span className="text-sm font-medium text-stone-800">{rows.length ? `${rows.length} rows ready` : "Choose a CSV file"}</span>
          <span className="text-xs text-stone-500">Columns: date, type, amount, description, category, source, reference. Empty categories use your automation rules.</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={readFile} aria-label="CSV file" />
        </label>
        {rows.length > 0 && (
          <div className="max-h-64 overflow-auto rounded-xl border border-stone-200">
            <table className="w-full text-sm">
              <tbody>
                {rows.slice(0, 50).map((r, i) => (
                  <tr key={i} className="border-b border-stone-100 last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 text-stone-500">{formatDate(r.date)}</td>
                    <td className="px-3 py-2">{r.description || "—"}</td>
                    <td className="px-3 py-2 text-stone-500">{r.category || "Auto"}</td>
                    <td className="px-3 py-2 text-right"><Money value={r.amount} tone={r.type} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={!account || !rows.length} loading={busy} onClick={submit}>Import {rows.length || ""}</Button>
        </div>
      </div>
    </Modal>
  );
};
