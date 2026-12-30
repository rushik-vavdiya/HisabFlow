import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, BellOff, BellRing, Check, Copy, MessageCircle, Send } from "lucide-react";

import { Button, Card, EmptyState, IconTile, Money, PageHeader, Spinner } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { lendingApi } from "../../features/lending/lendingSlice.js";
import { runAction, useCan, useDataChanged, useLoader } from "../../hooks/useApp.js";
import { formatDate, relativeDay } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";
import { copyReminder, whatsappLink } from "./reminder.js";

const LendingEntryForm = dialog(() => import("./LendingForms.jsx"), "LendingEntryForm");
const PersonForm = dialog(() => import("./LendingForms.jsx"), "PersonForm");
const ReminderForm = dialog(() => import("./LendingForms.jsx"), "ReminderForm");

export const LendingDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const can = useCan();
  const [modal, setModal] = useState(null);
  const { data: party, error, reload } = useLoader(() => lendingApi.get(id), [id]);
  useDataChanged(reload);
  if (error) return <EmptyState title={error} />;
  if (!party) return <Spinner />;

  const open = party.balance !== 0;
  const collect = party.balance > 0;
  // Newest first, with the balance as it stood after each entry
  let running = 0;
  const history = [...party.entries]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((entry) => {
      if (!entry.isReversed) running += entry.kind === "gave" ? entry.amount : -entry.amount;
      return { ...entry, running };
    })
    .reverse();

  const undo = async (entry) => {
    const message = entry.account ? "Undo this entry? The account balance is put back too." : "Undo this entry?";
    if (await confirmAction(message, { confirmLabel: "Undo entry" })) await runAction(() => lendingApi.undo(id, entry._id || entry.id), "Entry undone");
    reload();
  };
  const remove = async () => {
    if (await confirmAction(`Remove ${party.name} and their history? Account balances are not changed.`)) {
      if (await runAction(() => lendingApi.remove(id), "Removed")) navigate("/lending");
    }
  };

  return (
    <>
      <PageHeader back={{ to: "/lending", label: "Lend & borrow" }} title={party.name} subtitle={party.phone || "No phone number saved"}>
        {can("record") && <>
          <Button icon={ArrowUpRight} onClick={() => setModal({ kind: "gave" })}>I gave money</Button>
          <Button variant="secondary" icon={ArrowDownLeft} onClick={() => setModal({ kind: "got" })}>I got money</Button>
        </>}
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <div className="space-y-5">
          <section className="surface px-6 py-6">
            <p className="eyebrow">{!open ? "All settled" : collect ? "You'll get" : "You'll pay"}</p>
            <Money value={Math.abs(party.balance)} tone={!open ? "neutral" : collect ? "income" : "expense"} className="mt-2 block text-[36px] font-medium leading-none tracking-tight" />
            {open && can("record") && (
              <Button className="mt-5" variant="success" icon={Check} onClick={() => setModal({ kind: collect ? "got" : "gave", settle: true })}>Settle up</Button>
            )}
          </section>

          {open && (
            <Card title="Reminder">
              <p className={`text-[13px] ${party.overdue ? "font-semibold text-red-700" : "text-stone-600"}`}>
                {party.dueDate ? `${formatDate(party.dueDate)} · ${relativeDay(party.dueDate)}` : "No reminder set."}
              </p>
              {can("record") && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" icon={BellRing} onClick={() => setModal("reminder")}>{party.dueDate ? "Change date" : "Set date"}</Button>
                  {party.dueDate && <Button size="sm" variant="ghost" icon={BellOff} onClick={async () => { await runAction(() => lendingApi.update(id, { dueDate: "" }), "Reminder removed"); reload(); }}>Remove</Button>}
                </div>
              )}
              {collect && party.smsAvailable && (
                <p className={`mt-3 text-xs ${party.smsError ? "text-red-700" : "text-stone-500"}`}>
                  {party.smsError || (!party.smsReminder ? "No automatic SMS. Change the date to turn it on." : !party.phone ? "Add their mobile number to send the SMS." : "They also get an SMS on this date.")}
                  {party.smsSentAt && ` Last SMS ${formatDate(party.smsSentAt)}.`}
                </p>
              )}
              {collect && (
                <div className="mt-4 border-t border-stone-100 pt-4">
                  <p className="mb-2 text-xs text-stone-500">Send {party.name} a message</p>
                  <div className="flex flex-wrap gap-2">
                    <a href={whatsappLink(party)} target="_blank" rel="noreferrer" className="inline-flex h-7 items-center gap-1.5 rounded-full bg-brand-600 px-3 text-xs font-medium text-white hover:bg-brand-500">
                      <MessageCircle className="size-3.5" /> WhatsApp
                    </a>
                    {party.smsAvailable && party.phone && can("record") && (
                      <Button size="sm" variant="secondary" icon={Send} onClick={async () => {
                        if (await confirmAction(`Send an SMS to ${party.name} now?`, { confirmLabel: "Send SMS", variant: "primary" })) await runAction(() => lendingApi.sendSms(id), "SMS passed to your phone");
                        reload();
                      }}>Send SMS now</Button>
                    )}
                    <Button size="sm" variant="secondary" icon={Copy} onClick={() => copyReminder(party)}>Copy message</Button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {(party.notes || can("record") || can("manage")) && (
            <Card title="Details">
              {party.notes && <p className="mb-3 whitespace-pre-line text-[13px] text-stone-600">{party.notes}</p>}
              <div className="flex flex-wrap gap-2">
                {can("record") && <Button size="sm" variant="secondary" onClick={() => setModal("edit")}>Edit details</Button>}
                {can("manage") && !open && <Button size="sm" variant="ghost" onClick={remove}>Remove person</Button>}
              </div>
            </Card>
          )}
        </div>

        <Card title="History">
          {history.length === 0 ? <EmptyState title="No entries yet" /> : (
            <ul className="divide-y divide-stone-100">
              {history.map((e) => {
                const gave = e.kind === "gave";
                return (
                  <li key={e._id || e.id} className={`flex items-start gap-3 py-3 ${e.isReversed ? "opacity-50" : ""}`}>
                    <IconTile icon={gave ? ArrowUpRight : ArrowDownLeft} tone={gave ? "expense" : "income"} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[13px] font-medium text-stone-900 ${e.isReversed ? "line-through" : ""}`}>{gave ? "You gave" : "You got"}{e.note && ` · ${e.note}`}</p>
                      <p className="text-xs text-stone-500">{formatDate(e.date)}{e.account && ` · ${e.account.name}`}{e.isReversed && " · Undone"}</p>
                      {!e.isReversed && can("manage") && <button type="button" className="link mt-1 text-xs" onClick={() => undo(e)}>Undo</button>}
                    </div>
                    <div className="text-right">
                      <Money value={e.amount} tone={gave ? "expense" : "income"} className={`block text-sm font-semibold ${e.isReversed ? "line-through" : ""}`} />
                      {!e.isReversed && <span className="text-[11px] text-stone-400">{e.running === 0 ? "Settled" : <>{e.running > 0 ? "To get " : "To pay "}<Money value={Math.abs(e.running)} tone="inherit" /></>}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {modal?.kind && <LendingEntryForm party={party} {...modal} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "edit" && <PersonForm party={party} onClose={() => setModal(null)} onSaved={reload} />}
      {modal === "reminder" && <ReminderForm party={party} onClose={() => setModal(null)} onSaved={reload} />}
    </>
  );
};
