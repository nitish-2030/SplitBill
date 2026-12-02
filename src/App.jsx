import { useState } from "react";
import Home from "./pages/Home";
import Expenses from "./pages/Expenses";
import Balances from "./pages/Balances";

export default function App() {
  const [page, setPage] = useState("home");

  if (page === "balances") {
    return <Balances onBack={() => setPage("expenses")} />;
  }
  if (page === "expenses") {
    return (
      <Expenses
        onBack={() => setPage("home")}
        onBalances={() => setPage("balances")}
      />
    );
  }
  return <Home onStart={() => setPage("expenses")} />;
}
