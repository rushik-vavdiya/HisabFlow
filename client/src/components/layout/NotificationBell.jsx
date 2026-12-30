import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime.js";
import { Bell, CalendarClock, CreditCard, FileText, Handshake, PiggyBank, Receipt, Repeat, Target } from "lucide-react";

import { fetchNotifications, notificationApi } from "../../features/notifications/notificationSlice.js";
import { runAction, useDismiss } from "../../hooks/useApp.js";
import { IconButton, IconTile } from "../common/ui.jsx";

dayjs.extend(relativeTime);
const ICONS = { bill: Receipt, emi: CalendarClock, budget: PiggyBank, card: CreditCard, recurring: Repeat, goal: Target, invoice: FileText, lending: Handshake };

export const NotificationBell = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, unread } = useSelector((state) => state.notifications.feed);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);

  useEffect(() => {
    const load = () => { if (!document.hidden) dispatch(fetchNotifications()); };
    load();
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", load); };
  }, [dispatch]);

  const openItem = async (item) => {
    setOpen(false);
    if (!item.isRead) await runAction(() => notificationApi.read(item.id));
    dispatch(fetchNotifications());
    navigate(item.link);
  };

  return (
    <div className="relative" ref={ref}>
      <IconButton icon={Bell} label="Notifications" onClick={() => { setOpen(!open); dispatch(fetchNotifications()); }}>
        {unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-semibold text-white ring-2 ring-canvas">{unread > 9 ? "9+" : unread}</span>}
      </IconButton>
      {open && (
        <div className="fixed inset-x-3 top-16 z-40 animate-pop overflow-hidden rounded-2xl border border-stone-200 bg-surface shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3.5">
            <span className="text-sm font-semibold text-stone-900">Notifications {unread > 0 && <span className="ml-1 text-xs font-normal text-stone-500">{unread} new</span>}</span>
            {unread > 0 && <button type="button" className="link text-xs" onClick={async () => { await runAction(notificationApi.readAll); dispatch(fetchNotifications()); }}>Mark all read</button>}
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            {items.length === 0 && <p className="p-8 text-center text-sm text-stone-500">You're all caught up</p>}
            {items.map((item) => (
              <button key={item.id} type="button" onClick={() => openItem(item)} className={`flex w-full gap-3 border-b border-stone-100 px-4 py-3 text-left transition last:border-0 hover:bg-stone-50 ${item.isRead ? "opacity-60" : ""}`}>
                <IconTile icon={ICONS[item.type] || Bell} tone={item.type === "goal" ? "income" : "neutral"} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-stone-900">{item.title}</span>
                  <span className="block text-xs text-stone-500">{item.message}</span>
                  <span className="mt-1 block text-[11px] text-stone-400">{dayjs(item.createdAt).fromNow()}</span>
                </span>
                {!item.isRead && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
