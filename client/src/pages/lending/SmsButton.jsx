import { MessageSquareText } from "lucide-react";

import { Button } from "../../components/common/ui.jsx";
import { confirmAction } from "../../components/common/Modal.jsx";
import { lendingApi } from "../../features/lending/lendingSlice.js";
import { runAction } from "../../hooks/useApp.js";
import { smsLink } from "./reminder.js";

// Sends through the saved gateway. Without one, it opens the phone's messaging app instead.
export const SmsButton = ({ party, gateway, onSent }) => {
  if (!gateway || !party.phone) {
    return (
      <a href={smsLink(party)} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-stone-200 bg-surface px-3 text-xs font-medium text-stone-800 hover:bg-stone-50">
        <MessageSquareText className="size-3.5" /> SMS
      </a>
    );
  }
  const send = async () => {
    if (!(await confirmAction(`Send an SMS to ${party.name} now?`, { confirmLabel: "Send SMS", variant: "primary" }))) return;
    await runAction(() => lendingApi.sendSms(party.id), "SMS passed to your phone");
    onSent?.();
  };
  return <Button size="sm" variant="secondary" icon={MessageSquareText} onClick={send}>SMS</Button>;
};
