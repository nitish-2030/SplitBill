import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nanoid } from "@reduxjs/toolkit";
import { X } from "lucide-react";
import { ToastContext } from "../context/toast";

export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    ({ message, action, duration = 3500, tone = "default" }) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      const id = nanoid();
      setToast({ id, message, action, tone });
      timerRef.current = setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
        timerRef.current = null;
      }, duration);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-20 z-50 mx-auto w-full max-w-md px-4"
        >
          <div
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 shadow-lg ${
              toast.tone === "error"
                ? "border-rose-300 bg-rose-600 text-white dark:border-rose-700 dark:bg-rose-700"
                : "border-slate-700 bg-slate-900 text-white dark:border-slate-600 dark:bg-slate-800"
            }`}
          >
            <p className="min-w-0 flex-1 break-words text-sm font-medium">
              {toast.message}
            </p>
            <div className="flex shrink-0 items-center gap-1">
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action.onClick();
                    dismissToast();
                  }}
                  className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-indigo-300 transition hover:bg-white/10 hover:text-indigo-200 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-white/40"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
