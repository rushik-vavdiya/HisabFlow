import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Plus } from "lucide-react";

import { Button, Card, Detail, EmptyState, Money, PageHeader, Progress } from "../../components/common/ui.jsx";
import { TransactionTable } from "../../components/tables/TransactionTable.jsx";
import { accountApi, fetchAccounts, fetchCards } from "../../features/accounts/accountSlice.js";
import { useCan, useDataChanged, useLoader } from "../../hooks/useApp.js";
import { formatDate, formatMoney, todayInput, toRupees } from "../../utils/format.js";
import { dialog } from "../../app/page.jsx";

const AccountForm = dialog(() => import("../../components/forms/AccountForms.jsx"), "AccountForm");
const FormModal = dialog(() => import("../../components/forms/FormFields.jsx"), "FormModal");
const PaymentForm = dialog(() => import("../../components/forms/PaymentForm.jsx"), "PaymentForm");
const TransactionForm = dialog(() => import("../../components/forms/TransactionForm.jsx"), "TransactionForm");

const CardTransactions = ({ id, version }) => {
  const { data } = useLoader(() => accountApi.getCard(id), [id, version]);
  return <Card title="Card transactions" className="mt-6">{data && <TransactionTable rows={data.transactions} />}</Card>;
};

export const CreditCardsPage = () => {
  const dispatch = useDispatch();
  const can = useCan();
  const cards = useSelector((state) => state.accounts.cards);
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => { dispatch(fetchCards()); }, [dispatch]);
  useDataChanged(useCallback(() => { dispatch(fetchCards()); setVersion((v) => v + 1); }, [dispatch]));
  const reload = () => { dispatch(fetchCards()); dispatch(fetchAccounts()); setVersion((v) => v + 1); };
  const close = () => setModal(null);
  const card = modal?.card;

  return (
    <>
      <PageHeader title="Credit cards" subtitle="Purchases are expenses; bill payments settle the card balance">
        {can("record") && cards.length > 0 && <Button variant="secondary" onClick={() => setModal({ kind: "purchase" })}>Add purchase</Button>}
        {can("manage") && <Button icon={Plus} onClick={() => setModal({ kind: "add" })}>Add card</Button>}
      </PageHeader>
      {cards.length === 0 && <Card><EmptyState title="No credit cards yet" /></Card>}
      <div className="grid gap-5 lg:grid-cols-2">
        {cards.map((c) => (
          <Card key={c.id} title={c.name} subtitle={[c.institution, c.accountNumber && `•••• ${c.accountNumber.slice(-4)}`].filter(Boolean).join(" · ") || "Credit card"}
            action={can("manage") && <Button size="sm" variant="ghost" onClick={() => setModal({ kind: "edit", card: c })}>Edit</Button>}>
            <div className="mb-4 flex items-end justify-between border-b border-stone-200 pb-4">
              <div><p className="eyebrow">Outstanding</p><Money value={c.outstanding} tone="expense" className="mt-1 block text-2xl font-semibold" /></div>
              <p className="text-xs text-stone-500">Limit {formatMoney(c.card.creditLimit)}</p>
            </div>
            <div className="mb-1.5 flex justify-between text-xs text-stone-500"><span>Utilisation</span><span>{Math.round((c.outstanding / c.card.creditLimit) * 100)}%</span></div>
            <Progress percent={(c.outstanding / c.card.creditLimit) * 100} tone={c.outstanding / c.card.creditLimit > 0.3 ? "bg-red-500" : "bg-emerald-500"} />
            <dl className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Detail name="Available"><Money value={c.availableLimit} /></Detail>
              <Detail name="Minimum due"><Money value={c.minimumDue} /></Detail>
              <Detail name="Due date">{formatDate(c.dueDate)}</Detail>
              <Detail name="Statement date">{formatDate(c.statementDate)}</Detail>
              <Detail name="Next statement">{formatDate(c.nextStatementDate)}</Detail>
              <Detail name="Interest rate">{c.card.interestRate}%</Detail>
            </dl>
            <div className="flex flex-wrap gap-2">
              {can("record") && c.outstanding > 0 && <Button size="sm" onClick={() => setModal({ kind: "pay", card: c })}>Pay bill</Button>}
              {can("manage") && <Button size="sm" variant="secondary" onClick={() => setModal({ kind: "charge", card: c })}>Add interest / fee</Button>}
              <Button size="sm" variant="ghost" onClick={() => setSelected(selected === c.id ? null : c.id)}>{selected === c.id ? "Hide" : "View"} transactions</Button>
            </div>
          </Card>
        ))}
      </div>
      {selected && <CardTransactions id={selected} version={version} />}

      {modal?.kind === "add" && <AccountForm cardOnly onClose={close} onSaved={reload} />}
      {modal?.kind === "edit" && <AccountForm account={card} onClose={close} onSaved={reload} />}
      {modal?.kind === "purchase" && <TransactionForm open cardsOnly type="expense" onClose={close} onSaved={reload} />}
      {modal?.kind === "pay" && (
        <PaymentForm title={`Pay ${card.name}`} amount={card.outstanding} liquidOnly onClose={close} onSaved={reload}
          onPay={(body) => accountApi.payCard(card.id, body.amount === card.outstanding ? { ...body, full: true } : body)}>
          <p className="text-xs text-stone-500">Full amount {formatMoney(card.outstanding)} · minimum due {formatMoney(card.minimumDue)}. Enter less for a partial payment.</p>
        </PaymentForm>
      )}
      {modal?.kind === "charge" && (
        <FormModal open title={`Charge on ${card.name}`} onClose={close} success="Charge recorded"
          fields={[
            { name: "kind", label: "Charge", type: "select", default: "interest", options: [{ value: "interest", label: "Interest" }, { value: "late_fee", label: "Late fee" }],
              onChange: (kind, setValue) => setValue("amount", toRupees(kind === "interest" ? card.estimatedInterest : card.card.lateFee)) },
            { name: "amount", label: "Amount (₹)", type: "money", default: toRupees(card.estimatedInterest) },
            { name: "date", label: "Date", type: "date", default: todayInput() },
          ]}
          onSubmit={async (body) => { await accountApi.chargeCard(card.id, body); reload(); }} />
      )}
    </>
  );
};
