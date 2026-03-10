import { useEffect, useMemo, useState } from "react";
import { createSubmission, fetchSubmissions } from "../api";

const DEFAULT_PARTIES = ["LLP", "NNP", "DCD", "PPP"];

function emptyForm() {
  return {
    pollingUnitCode: "",
    lga: "",
    totalAccreditedVoters: "",
    totalRejectedVotes: "0",
    votesByParty: {
      LLP: "",
      NNP: "",
      DCD: "",
      PPP: ""
    }
  };
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function StatusPill({ status }) {
  const map = {
    pending: "pill pending",
    partially_approved: "pill partial",
    fully_approved: "pill approved",
    rejected: "pill rejected"
  };

  return <span className={map[status] || "pill"}>{status.replaceAll("_", " ")}</span>;
}

export default function InecConsole() {
  const [form, setForm] = useState(emptyForm());
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  async function loadSubmissions() {
    try {
      setLoading(true);
      const data = await fetchSubmissions();
      setSubmissions(data.submissions || []);
    } catch (err) {
      setError(err.message || "Failed to load submissions.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSubmissions();
  }, []);

  const totalPending = useMemo(() => {
    return submissions.filter((item) => item.computedStatus === "pending").length;
  }, [submissions]);

  const totalApproved = useMemo(() => {
    return submissions.filter((item) => item.computedStatus === "fully_approved").length;
  }, [submissions]);

  function updatePartyVote(party, value) {
    setForm((prev) => ({
      ...prev,
      votesByParty: {
        ...prev.votesByParty,
        [party]: value
      }
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    try {
      setSaving(true);
      await createSubmission({
        pollingUnitCode: form.pollingUnitCode,
        lga: form.lga,
        totalAccreditedVoters: Number(form.totalAccreditedVoters || 0),
        totalRejectedVotes: Number(form.totalRejectedVotes || 0),
        votesByParty: Object.fromEntries(
          Object.entries(form.votesByParty).map(([party, value]) => [party, Number(value || 0)])
        )
      });

      setForm(emptyForm());
      await loadSubmissions();
    } catch (err) {
      setError(err.message || "Failed to submit result.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid-two">
      <section className="card">
        <div className="section-head">
          <div>
            <h2>Submit Polling Unit Result</h2>
            <p className="subtle">
              Enter PU details, total accredited voters, rejected votes, and party vote breakdown.
            </p>
          </div>
        </div>

        {error ? <div className="alert error">{error}</div> : null}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label>Polling Unit Code</label>
            <input
              value={form.pollingUnitCode}
              onChange={(e) => setForm((prev) => ({ ...prev, pollingUnitCode: e.target.value }))}
              placeholder="PU-010"
            />
          </div>

          <div className="field">
            <label>Local Government Area</label>
            <input
              value={form.lga}
              onChange={(e) => setForm((prev) => ({ ...prev, lga: e.target.value }))}
              placeholder="Nnewi South"
            />
          </div>

          <div className="field">
            <label>Total Accredited Voters</label>
            <input
              type="number"
              value={form.totalAccreditedVoters}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, totalAccreditedVoters: e.target.value }))
              }
              placeholder="120"
            />
          </div>

          <div className="field">
            <label>Rejected Votes</label>
            <input
              type="number"
              value={form.totalRejectedVotes}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, totalRejectedVotes: e.target.value }))
              }
              placeholder="5"
            />
          </div>

          <div className="party-block">
            <h3>Votes by Party</h3>
            <div className="party-grid">
              {DEFAULT_PARTIES.map((party) => (
                <div className="field" key={party}>
                  <label>{party}</label>
                  <input
                    type="number"
                    value={form.votesByParty[party]}
                    onChange={(e) => updatePartyVote(party, e.target.value)}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="action-line">
            <button className="primary-btn" disabled={saving}>
              {saving ? "Submitting..." : "Submit Result"}
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={loadSubmissions}
            >
              Refresh
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h2>Submission Summary</h2>
        <div className="metric-row">
          <div className="metric-box">
            <span>Total Records</span>
            <strong>{submissions.length}</strong>
          </div>
          <div className="metric-box">
            <span>Pending</span>
            <strong>{totalPending}</strong>
          </div>
          <div className="metric-box">
            <span>Fully Approved</span>
            <strong>{totalApproved}</strong>
          </div>
        </div>

        <div className="note-box">
          <strong>Demo logic:</strong>
          <p>
            Each result submission automatically creates approval tasks for the party
            agents assigned to that polling unit. Those agents use the separate portal
            to approve or reject. The INEC portal updates as approvals come in.
          </p>
        </div>
      </section>

      <section className="card full-span">
        <div className="section-head">
          <div>
            <h2>Submitted Polling Unit Records</h2>
            <p className="subtle">
              View approval progress, party breakdowns, and record validity.
            </p>
          </div>
        </div>

        {loading ? (
          <p>Loading submissions...</p>
        ) : submissions.length === 0 ? (
          <p className="subtle">No submissions yet.</p>
        ) : (
          <div className="record-list">
            {submissions.map((item) => {
              const turnout =
                item.totalAccreditedVoters > 0
                  ? ((item.totalVotesCast / item.totalAccreditedVoters) * 100).toFixed(2)
                  : "0.00";

              const expanded = expandedId === item.id;

              return (
                <div className="record-card" key={item.id}>
                  <div className="record-head">
                    <div>
                      <h3>
                        {item.pollingUnitCode} | {item.lga}
                      </h3>
                      <p className="subtle">
                        Submitted {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <StatusPill status={item.computedStatus} />
                  </div>

                  <div className="metric-row">
                    <div className="metric-box">
                      <span>Accredited</span>
                      <strong>{formatNumber(item.totalAccreditedVoters)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Votes Cast</span>
                      <strong>{formatNumber(item.totalVotesCast)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Valid Votes</span>
                      <strong>{formatNumber(item.totalValidVotes)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Rejected</span>
                      <strong>{formatNumber(item.totalRejectedVotes)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Candidates with Votes</span>
                      <strong>{formatNumber(item.candidateCount)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Turnout</span>
                      <strong>{turnout}%</strong>
                    </div>
                  </div>

                  <div className="hash-row">
                    <div>
                      <small>Record Hash</small>
                      <code>{item.recordHash}</code>
                    </div>
                    <div>
                      <small>Integrity</small>
                      <strong className={item.integrityValid ? "ok" : "bad"}>
                        {item.integrityValid ? "Valid" : "Invalid"}
                      </strong>
                    </div>
                  </div>

                  <div className="approval-box">
                    <h4>Approval Progress</h4>
                    <div className="approval-grid">
                      {item.approvalTasks.map((task) => (
                        <div className="approval-pill-box" key={task.taskId}>
                          <strong>{task.party}</strong>
                          <span>{task.approverName}</span>
                          <span className={`mini-status ${task.status}`}>{task.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    className="secondary-btn"
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                  >
                    {expanded ? "Hide Details" : "View Breakdown"}
                  </button>

                  {expanded ? (
                    <div className="details-block">
                      <h4>Party Vote Breakdown</h4>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Party</th>
                            <th>Votes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(item.votesByParty).map(([party, votes]) => (
                            <tr key={party}>
                              <td>{party}</td>
                              <td>{formatNumber(votes)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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