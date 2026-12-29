import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button, EmptyState } from "../common/ui.jsx";

// columns: [{ key, header, render?, align? }]
export const DataTable = ({ columns, rows, onRowClick, empty = "No records yet", rowKey = "id" }) => {
  if (!rows?.length) return <EmptyState title={empty} />;
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr className="text-left text-xs text-stone-500">
            {columns.map((column) => (
              <th key={column.key} className={`whitespace-nowrap px-4 border-b border-stone-200 px-3 py-2 font-medium ${column.align === "right" ? "text-right" : ""}`}>{column.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row[rowKey] ?? index} onClick={onRowClick ? () => onRowClick(row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? (e) => e.key === "Enter" && e.target === e.currentTarget && onRowClick(row) : undefined}
              className={`group/row border-b border-stone-100 ${onRowClick ? "cursor-pointer" : ""}`}>
              {columns.map((column) => (
                <td key={column.key} className={`px-3 py-2.5 transition-colors group-hover/row:bg-stone-50 ${column.align === "right" ? "text-right whitespace-nowrap" : ""}`}>
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const Pagination = ({ page, pages, total, onChange }) =>
  pages > 1 ? (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4 text-sm text-stone-500">
      <span>Page {page} of {pages} · {total} records</span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next <ChevronRight className="size-3.5" /></Button>
      </div>
    </div>
  ) : null;
