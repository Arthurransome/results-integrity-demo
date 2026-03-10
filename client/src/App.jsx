import { useState } from "react";
import InecConsole from "./pages/InecConsole";
import AggregationView from "./pages/AggregationView";

export default function App() {
  const [tab, setTab] = useState("inec");

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Election Result Integrity System</p>
          <h1>INEC Official Portal</h1>
          <p className="subtle">
            Submit polling unit results, monitor approval progress, and verify aggregation integrity.
          </p>
        </div>

        <div className="nav-row">
          <button
            className={tab === "inec" ? "tab-btn active" : "tab-btn"}
            onClick={() => setTab("inec")}
          >
            Result Upload / Integrity
          </button>
          <button
            className={tab === "aggregation" ? "tab-btn active" : "tab-btn"}
            onClick={() => setTab("aggregation")}
          >
            Aggregation View
          </button>
        </div>
      </header>

      {tab === "inec" ? <InecConsole /> : <AggregationView />}
    </div>
  );
}