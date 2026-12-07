import {
  BedDouble,
  Car,
  Gamepad2,
  Package,
  Receipt,
  ShoppingBag,
  Utensils,
} from "lucide-react";

export const CATEGORY_META = {
  food: {
    label: "Food",
    Icon: Utensils,
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    barClass: "bg-amber-500",
  },
  travel: {
    label: "Travel",
    Icon: Car,
    badgeClass:
      "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
    barClass: "bg-sky-500",
  },
  stay: {
    label: "Stay",
    Icon: BedDouble,
    badgeClass:
      "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
    barClass: "bg-violet-500",
  },
  shopping: {
    label: "Shopping",
    Icon: ShoppingBag,
    badgeClass:
      "bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300",
    barClass: "bg-pink-500",
  },
  fun: {
    label: "Fun",
    Icon: Gamepad2,
    badgeClass:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    barClass: "bg-emerald-500",
  },
  bills: {
    label: "Bills",
    Icon: Receipt,
    badgeClass:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
    barClass: "bg-indigo-500",
  },
  other: {
    label: "Other",
    Icon: Package,
    badgeClass:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    barClass: "bg-slate-500",
  },
};

export function getCategoryMeta(category) {
  return CATEGORY_META[category] ?? CATEGORY_META.other;
}
