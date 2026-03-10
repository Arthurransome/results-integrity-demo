import { useState } from "react";
import { loginApprover } from "./api";

export default function Login({ onSuccess }) {
  const [agentId, setAgentId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);
      const data = await loginApprover({ agentId, password });
      onSuccess({
        token: data.token,
        user: data.user
      });
    } catch (err) {
      setError(err.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <p className="eyebrow">Party Agent Portal</p>
        <h1>Polling Unit Approval Login</h1>
        <p className="subtle">
          Each account is restricted to one party and one polling unit.
        </p>

        {error ? <div className="alert error">{error}</div> : null}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label>Agent ID</label>
            <input
              value={agentId}
              onChange={(e) => setAgentId(e.target.value)}
              placeholder="LLP-PU010-01"
            />
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="demo123"
            />
          </div>

          <button className="primary-btn" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="note-box">
          <strong>Demo accounts seeded in backend:</strong>
          <p>LLP-PU010-01 / demo123</p>
          <p>NNP-PU010-01 / demo123</p>
          <p>DCD-PU010-01 / demo123</p>
          <p>LLP-PU011-01 / demo123</p>
        </div>
      </div>
    </div>
  );
}