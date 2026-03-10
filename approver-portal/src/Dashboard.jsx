import { useEffect, useState } from "react";
import { approveTask, fetchDashboard, rejectTask } from "./api";

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

export default function Dashboard({ token, user, onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [error, setError] = useState("");

  async function loadDashboard() {
    try {
      setLoading(true);
      setError("");
      const result = await fetchDashboard(token);
      setData(result);
    } catch (err) {
      setError(err.message || "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [token]);

  async function handleApprove(taskId) {
    try {
      setBusyTaskId(taskId);
      await approveTask(token, taskId);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Approval failed.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleReject(taskId) {
    try {
      setBusyTaskId(taskId);
      await rejectTask(token, taskId);
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Rejection failed.");
    } finally {
      setBusyTaskId(null);
    }
  }

  if (loading) {
    return <div className="shell"><div className="card"><p>Loading dashboard...</p></div></div>;
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Party Agent Workspace</p>
          <h1>Approval Dashboard</h1>
          <p className="subtle">
            Logged in as {user.name} | {user.party} | {user.pollingUnitCode}
          </p>
        </div>

        <div className="nav-row">
          <button className="secondary-btn" onClick={loadDashboard}>Refresh</button>
          <button className="secondary-btn" onClick={onLogout}>Logout</button>
        </div>
      </header>

      {error ? <div className="alert error">{error}</div> : null}

      <section className="card">
        <h2>Assignment Details</h2>
        <div className="metric-row">
          <div className="metric-box">
            <span>Party</span>
            <strong>{data.approver.party}</strong>
          </div>
          <div className="metric-box">
            <span>Polling Unit</span>
            <strong>{data.approver.pollingUnitCode}</strong>
          </div>
          <div className="metric-box">
            <span>LGA</span>
            <strong>{data.approver.lga}</strong>
          </div>
          <div className="metric-box">
            <span>Total Tasks</span>
            <strong>{data.tasks.length}</strong>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>Submission Tasks</h2>

        {data.tasks.length === 0 ? (
          <p className="subtle">No assigned submission tasks found.</p>
        ) : (
          <div className="record-list">
            {data.tasks.map((item) => {
              const submission = item.submission;
              const totalValidVotes = submission.totalValidVotes || 0;

              return (
                <div className="record-card" key={item.taskId}>
                  <div className="record-head">
                    <div>
                      <h3>
                        {submission.pollingUnitCode} | {submission.lga}
                      </h3>
                      <p className="subtle">
                        Submitted {new Date(submission.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span className={`pill ${item.taskStatus === "approved" ? "approved" : item.taskStatus === "rejected" ? "rejected" : "pending"}`}>
                      {item.taskStatus}
                    </span>
                  </div>

                  <div className="metric-row">
                    <div className="metric-box">
                      <span>Accredited</span>
                      <strong>{formatNumber(submission.totalAccreditedVoters)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Votes Cast</span>
                      <strong>{formatNumber(submission.totalVotesCast)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Valid Votes</span>
                      <strong>{formatNumber(submission.totalValidVotes)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Rejected</span>
                      <strong>{formatNumber(submission.totalRejectedVotes)}</strong>
                    </div>
                  </div>

                  <div className="details-block">
                    <h4>Party Vote Breakdown</h4>
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Party</th>
                          <th>Votes</th>
                          <th>Percentage</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(submission.votesByParty).map(([party, votes]) => {
                          const percent =
                            totalValidVotes > 0 ? ((votes / totalValidVotes) * 100).toFixed(2) : "0.00";

                          return (
                            <tr key={party}>
                              <td>{party}</td>
                              <td>{formatNumber(votes)}</td>
                              <td>{percent}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="hash-row">
                    <div>
                      <small>Submission Hash</small>
                      <code>{submission.recordHash}</code>
                    </div>
                    <div>
                      <small>Integrity Check</small>
                      <strong className={submission.integrityValid ? "ok" : "bad"}>
                        {submission.integrityValid ? "Valid" : "Invalid"}
                      </strong>
                    </div>
                  </div>

                  {item.taskStatus === "pending" ? (
                    <div className="action-line">
                      <button
                        className="primary-btn"
                        disabled={busyTaskId === item.taskId}
                        onClick={() => handleApprove(item.taskId)}
                      >
                        {busyTaskId === item.taskId ? "Processing..." : "Approve"}
                      </button>
                      <button
                        className="secondary-btn"
                        disabled={busyTaskId === item.taskId}
                        onClick={() => handleReject(item.taskId)}
                      >
                        {busyTaskId === item.taskId ? "Processing..." : "Reject"}
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}