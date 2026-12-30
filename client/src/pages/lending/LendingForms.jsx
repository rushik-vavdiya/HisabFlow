import { useEffect, useState } from "react";
import { FormModal } from "../../components/forms/FormFields.jsx";
import { lendingApi } from "../../features/lending/lendingSlice.js";
import { useLookups } from "../../hooks/useApp.js";
import { formatMoney, todayInput, toInputDate, toRupees } from "../../utils/format.js";

const NEW_PERSON = "new";

const balanceHint = (person) =>
  !person || !person.balance ? undefined : person.balance > 0 ? `Owes you ${formatMoney(person.balance)}` : `You owe ${formatMoney(-person.balance)}`;

// Records money given or received. Pass a party to skip choosing one, and settle to prefill the open balance.
const EntryModal = ({ party, people, smsAvailable, kind, settle, onClose, onSaved }) => {
  const { liquidOptions, refreshAccounts } = useLookups();
  const isNew = (v) => v.party !== NEW_PERSON;
  const fields = [
    { name: "kind", label: "What happened", type: "select", default: kind || "gave", full: true,
      options: [{ value: "gave", label: "I gave money" }, { value: "got", label: "I got money" }] },
    !party && { name: "party", label: "Person", type: "select", full: true, default: people.length ? "" : NEW_PERSON,
      placeholder: "Select a person",
      options: [{ value: NEW_PERSON, label: "+ New person" }, ...people.map((p) => ({ value: p.id, label: p.balance ? `${p.name} · ${balanceHint(p)}` : p.name }))] },
    !party && { name: "name", label: "Name", hidden: isNew },
    !party && { name: "phone", label: "Phone (for reminders)", required: false, hidden: isNew, placeholder: "98765 43210" },
    { name: "amount", label: "Amount (₹)", type: "money", default: settle ? toRupees(Math.abs(party.balance)) : "" },
    { name: "date", label: "Date", type: "date", default: todayInput() },
    { name: "account", label: "Account", type: "select", required: false, options: liquidOptions,
      placeholder: "Don't change any account", hint: "Pick one to update its balance too" },
    { name: "dueDate", label: "Remind me on", type: "date", required: false, hint: "When to return or collect it" },
    smsAvailable && !settle && { name: "smsReminder", label: "Also send them an SMS on that date, if they owe you", type: "checkbox", default: party?.smsReminder },
    { name: "note", label: "Note", required: false, full: true, placeholder: "What was it for?" },
  ].filter(Boolean);

  return (
    <FormModal open wide title={settle ? `Settle with ${party.name}` : party ? party.name : "New entry"} onClose={onClose}
      fields={fields} success="Entry saved"
      onSubmit={async ({ party: chosen, ...body }) => {
        if (!party && !body.smsReminder) delete body.smsReminder;
        const id = party?.id || (chosen === NEW_PERSON ? undefined : chosen);
        await lendingApi.addEntry(id ? { ...body, party: id, name: undefined, phone: undefined } : body);
        refreshAccounts();
        onSaved?.();
      }}>
      {party && balanceHint(party) && <p className="text-xs text-stone-500">{balanceHint(party)}.</p>}
    </FormModal>
  );
};

export const LendingEntryForm = (props) => {
  const [lookup, setLookup] = useState(props.party ? { people: [], smsAvailable: props.party.smsAvailable } : null);
  const needsLookup = !props.party;
  useEffect(() => {
    if (!needsLookup) return;
    lendingApi.list().then(setLookup).catch(() => setLookup({ people: [] }));
  }, [needsLookup]);
  return lookup && <EntryModal {...props} people={lookup.people} smsAvailable={lookup.smsAvailable} />;
};

export const PersonForm = ({ party, onClose, onSaved }) => (
  <FormModal open title="Edit person" onClose={onClose} success="Saved"
    fields={[
      { name: "name", label: "Name", full: true },
      { name: "phone", label: "Phone", required: false, keepEmpty: true, full: true },
      { name: "notes", label: "Notes", type: "textarea", required: false, keepEmpty: true, full: true },
    ]}
    defaults={{ name: party.name, phone: party.phone, notes: party.notes }}
    onSubmit={async (body) => { await lendingApi.update(party.id, body); onSaved(); }} />
);

export const ReminderForm = ({ party, onClose, onSaved }) => (
  <FormModal open title="Set reminder" onClose={onClose} success="Reminder saved"
    fields={[
      { name: "dueDate", label: "Remind me on", type: "date", full: true, default: toInputDate(party.dueDate) || todayInput() },
      party.smsAvailable && party.balance > 0 && { name: "smsReminder", label: "Also send them an SMS on that date", type: "checkbox", default: party.smsReminder },
    ].filter(Boolean)}
    onSubmit={async (body) => { await lendingApi.update(party.id, body); onSaved(); }} />
);
