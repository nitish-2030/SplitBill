import { useState } from "react";
import Home from "./pages/Home";
import Expenses from "./pages/Expenses";

export default function App() {
  const [page, setPage] = useState("home");

  if (page === "expenses") {
    return <Expenses onBack={() => setPage("home")} />;
  }
  return <Home onStart={() => setPage("expenses")} />;
}
