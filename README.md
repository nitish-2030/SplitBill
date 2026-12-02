# SplitBill

A mobile-first group expense splitter built to track shared costs in INR (₹) and settle up with the fewest possible transactions.

## Features

- **Group setup**: Name a group and add/remove members with duplicate protection.
- **Expense tracking**: Add expenses with custom or full-group splits, live per-person preview, and delete confirmation.
- **Exact paise math & minimum settlements**: Deterministic integer-paise splitting so totals always balance to zero, paired with greedy minimum-transaction settle-up.
- **Shareable summary**: Copy plain-text settlement summaries or share directly on WhatsApp.
- **Offline persistence**: Automatically saves group state to `localStorage` (`splitbill:v1`) with one-click reset.

## Tech Stack

- React 19 + Vite
- Redux Toolkit & React Redux
- Tailwind CSS v4
- Lucide React

## Getting Started

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```
