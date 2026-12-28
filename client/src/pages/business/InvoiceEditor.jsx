import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Plus, Trash2, UserPlus } from "lucide-react";

import toast from "react-hot-toast";
import dayjs from "dayjs";
import { Modal } from "../../components/common/Modal.jsx";
import { Button, IconButton, Money } from "../../components/common/ui.jsx";
import { Field, Select, inputClass } from "../../components/forms/Field.jsx";
import { ContactForm } from "./ContactsPage.jsx";
import { fetchContacts, invoiceApi } from "../../features/planning/planningSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { getErrorMessage } from "../../services/api.js";
import { todayInput, toInputDate, toPaise, toRupees } from "../../utils/format.js";

const blankItem = () => ({ description: "", quantity: "1", unitPrice: "" });
const lineTotal = (item) => {
  const price = toPaise(item.unitPrice);
  const qty = Number(item.quantity);
  return price > 0 && qty > 0 ? Math.round(price * qty) : 0;
};

export const InvoiceEditor = ({ invoice, onClose, onSaved }) => {
  const dispatch = useDispatch();
  const { categoryNames } = useLookups();
  const contacts = useSelector((state) => state.planning.contacts);
  useEffect(() => { dispatch(fetchContacts()); }, [dispatch]);

  const [form, setForm] = useState(() => invoice ? {
    contact: invoice.contact.id, issueDate: toInputDate(invoice.issueDate), dueDate: toInputDate(invoice.dueDate),
    discount: toRupees(invoice.discount), taxPercent: String(invoice.taxPercent), category: invoice.category, notes: invoice.notes,
  } : { contact: "", issueDate: todayInput(), dueDate: dayjs().add(15, "day").format("YYYY-MM-DD"), discount: "0", taxPercent: "0", category: "Business income", notes: "" });
  const [items, setItems] = useState(() => invoice ? invoice.items.map((i) => ({ description: i.description, quantity: String(i.quantity), unitPrice: toRupees(i.unitPrice) })) : [blankItem()]);
  const [addingContact, setAddingContact] = useState(false);
  const [busy, setBusy] = useState(false);

  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const setItem = (index, key, value) => setItems(items.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  const subtotal = items.reduce((sum, item) => sum + lineTotal(item), 0);
  const discount = toPaise(form.discount || "0");
  const taxPercent = Number(form.taxPercent || 0);
  const taxable = Math.max(0, subtotal - (discount || 0));
  const tax = Math.round((taxable * (taxPercent || 0)) / 100);

  const save = async (draft) => {
    if (!form.contact) return toast.error("Choose a customer");
    if (items.some((i) => !i.description.trim() || !lineTotal(i))) return toast.error("Complete every line item");
    if (!Number.isFinite(discount) || !(taxPercent >= 0 && taxPercent <= 100)) return toast.error("Check the discount and tax");
    setBusy(true);
    try {
      const body = {
        ...form, discount, taxPercent, draft,
        items: items.map((i) => ({ description: i.description.trim(), quantity: Number(i.quantity), unitPrice: toPaise(i.unitPrice) })),
      };
      const saved = invoice ? await invoiceApi.update(invoice.id, body) : await invoiceApi.create(body);
      toast.success(draft ? "Draft saved" : "Invoice saved");
      onSaved(saved);
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  if (addingContact) {
    return <ContactForm contact={{}} onClose={() => setAddingContact(false)} onSaved={(c) => { dispatch(fetchContacts()); setForm((f) => ({ ...f, contact: c.id })); }} />;
  }

  return (
    <Modal open wide title={invoice ? `Edit ${invoice.number}` : "New invoice"} onClose={onClose}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <div className="flex items-end gap-2">
              <Field label="Customer" className="flex-1">
                <Select options={contacts.map((c) => ({ value: c.id, label: c.name }))} placeholder="Select customer" {...bind("contact")} />
              </Field>
              <Button variant="secondary" icon={UserPlus} onClick={() => setAddingContact(true)}>New</Button>
            </div>
          </div>
          <Field label="Issue date"><input type="date" className={inputClass} {...bind("issueDate")} /></Field>
          <Field label="Due date"><input type="date" className={inputClass} {...bind("dueDate")} /></Field>
        </div>

        <div className="rounded-xl border border-stone-200 p-3">
          <div className="mb-2 hidden grid-cols-[1fr_80px_120px_110px_36px] gap-2 px-1 text-xs font-medium text-stone-500 sm:grid">
            <span>Item</span><span>Qty</span><span>Price (₹)</span><span className="text-right">Amount</span><span />
          </div>
          <div className="space-y-2">
            {items.map((item, i) => (
              <div key={i} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_80px_120px_110px_36px]">
                <input className={`${inputClass} col-span-2 sm:col-span-1`} placeholder="Description" aria-label={`Item ${i + 1} description`} value={item.description} onChange={(e) => setItem(i, "description", e.target.value)} />
                <input className={inputClass} inputMode="decimal" aria-label={`Item ${i + 1} quantity`} value={item.quantity} onChange={(e) => setItem(i, "quantity", e.target.value)} />
                <input className={inputClass} inputMode="decimal" placeholder="0.00" aria-label={`Item ${i + 1} price`} value={item.unitPrice} onChange={(e) => setItem(i, "unitPrice", e.target.value)} />
                <Money value={lineTotal(item)} className="text-right text-sm font-medium" />
                <IconButton icon={Trash2} label="Remove item" disabled={items.length === 1} className="disabled:opacity-30" onClick={() => setItems(items.filter((_, j) => j !== i))} />
              </div>
            ))}
          </div>
          <Button size="sm" variant="ghost" icon={Plus} className="mt-2" onClick={() => setItems([...items, blankItem()])}>Add item</Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Discount (₹)"><input className={inputClass} inputMode="decimal" {...bind("discount")} /></Field>
          <Field label="Tax / GST (%)"><input className={inputClass} inputMode="decimal" {...bind("taxPercent")} /></Field>
          <Field label="Income category">
            <input className={inputClass} list="invoice-categories" {...bind("category")} />
            <datalist id="invoice-categories">{categoryNames("income").map((c) => <option key={c} value={c} />)}</datalist>
          </Field>
        </div>
        <Field label="Notes"><textarea rows={2} className={inputClass} {...bind("notes")} /></Field>

        <dl className="ml-auto w-full max-w-xs space-y-1.5 rounded-xl bg-stone-50 p-4 text-sm">
          <div className="flex justify-between"><dt className="text-stone-500">Subtotal</dt><dd><Money value={subtotal} /></dd></div>
          <div className="flex justify-between"><dt className="text-stone-500">Discount</dt><dd><Money value={discount || 0} /></dd></div>
          <div className="flex justify-between"><dt className="text-stone-500">Tax</dt><dd><Money value={tax} /></dd></div>
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold"><dt>Total</dt><dd><Money value={taxable + tax} /></dd></div>
        </dl>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {(!invoice || invoice.status === "draft") && <Button variant="secondary" disabled={busy} onClick={() => save(true)}>Save draft</Button>}
          <Button loading={busy} onClick={() => save(false)}>{invoice?.status === "unpaid" ? "Save changes" : "Issue invoice"}</Button>
        </div>
      </div>
    </Modal>
  );
};
