import { useEffect, useState } from "react";
import Login from "./Login";
import Dashboard from "./Dashboard";

const STORAGE_KEY = "approver_session";

export default function App() {
  const [session, setSession] = useState(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  });

  useEffect(() => {
    if (session) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [session]);

  if (!session?.token) {
    return <Login onSuccess={setSession} />;
  }

  return (
    <Dashboard
      token={session.token}
      user={session.user}
      onLogout={() => setSession(null)}
    />
  );
}