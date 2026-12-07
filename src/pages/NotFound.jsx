import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import ThemeToggle from "../components/ThemeToggle";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found · SplitBill";
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 px-4 py-6 text-slate-900 sm:py-10 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex justify-end">
          <ThemeToggle />
        </div>

        <main className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-400">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Page not found
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            The page you are looking for does not exist or may have moved.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Go home</span>
          </Link>
        </main>
      </div>
    </div>
  );
}
