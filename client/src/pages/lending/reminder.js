import toast from "react-hot-toast";
import { formatDate, formatMoney } from "../../utils/format.js";

// A polite message the user can send to someone who owes them
export const reminderText = (party) =>
  `Hi ${party.name}, a friendly reminder that ${formatMoney(party.balance)} is pending${party.dueDate ? ` (due ${formatDate(party.dueDate)})` : ""}. Thank you.`;

// Opens WhatsApp with the message ready. Ten digit numbers are taken as Indian mobiles.
export const whatsappLink = (party) => {
  const digits = (party.phone || "").replace(/\D/g, "").replace(/^0+/, "");
  return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(reminderText(party))}`;
};

// Opens the phone's own messaging app with the message ready
export const smsLink = (party) => {
  const digits = (party.phone || "").replace(/\D/g, "").replace(/^0+/, "");
  const number = !digits ? "" : `+${digits.length === 10 ? `91${digits}` : digits}`;
  return `sms:${number}?body=${encodeURIComponent(reminderText(party))}`;
};

export const copyReminder = async (party) => {
  try {
    await navigator.clipboard.writeText(reminderText(party));
    toast.success("Message copied");
  } catch {
    toast.error("Could not copy the message");
  }
};
