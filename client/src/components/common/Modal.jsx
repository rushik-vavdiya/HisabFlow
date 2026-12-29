import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

import { Button } from "./ui.jsx";

export const Modal = ({ open, title, onClose, children, wide }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center animate-fade bg-stone-950/45 p-0 backdrop-blur-[3px] dark:bg-black/60 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full animate-sheet overflow-y-auto rounded-t-3xl border border-stone-200 bg-surface shadow-pop sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}>
        <div className="sticky top-0 bg-surface z-10 flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <h2 className="display text-[28px] leading-none text-stone-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-stone-500 transition-all duration-300 hover:rotate-90 hover:bg-stone-100 hover:text-stone-900"><X className="size-4" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body
  );
};

let showConfirm = null;

// Promise-based replacement for window.confirm
export const confirmAction = (message, options = {}) =>
  new Promise((resolve) => {
    if (!showConfirm) return resolve(window.confirm(message));
    showConfirm({ message, ...options, resolve });
  });

export const ConfirmHost = () => {
  const [request, setRequest] = useState(null);
  useEffect(() => {
    showConfirm = setRequest;
    return () => { showConfirm = null; };
  }, []);
  if (!request) return null;
  const finish = (value) => { request.resolve(value); setRequest(null); };
  return (
    <Modal open title={request.title || "Please confirm"} onClose={() => finish(false)}>
      <p className="text-sm text-stone-700">{request.message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => finish(false)}>Cancel</Button>
        <Button variant={request.variant || "danger"} onClick={() => finish(true)} autoFocus>{request.confirmLabel || "Confirm"}</Button>
      </div>
    </Modal>
  );
};
