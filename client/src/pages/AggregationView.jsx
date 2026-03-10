import { useEffect, useState } from "react";
import { fetchAggregation } from "../api";

function formatNumber(value) {
  return Number(value || 0).toLocaleString();
}

function partyLeaders(votesByParty = {}) {
  return Object.entries(votesByParty).sort((a, b) => b[1] - a[1]);
}

export default function AggregationView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expandedLga, setExpandedLga] = useState(null);
  const [error, setError] = useState("");

  async function loadAggregation() {
    try {
      setLoading(true);
      setError("");
      const result = await fetchAggregation();
      setData(result);
    } catch (err) {
      setError(err.message || "Failed to load aggregation.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAggregation();
  }, []);

  if (loading) {
    return <div className="card"><p>Loading aggregation...</p></div>;
  }

  if (error) {
    return <div className="card"><div className="alert error">{error}</div></div>;
  }

  const overallLeaders = partyLeaders(data?.overall?.votesByParty || {});

  return (
    <div className="grid-one">
      <section className="card">
        <div className="section-head">
          <div>
            <h2>Overall Approved Aggregation</h2>
            <p className="subtle">
              Only fully approved and integrity-valid child polling unit records are aggregated.
            </p>
          </div>
          <button className="secondary-btn" onClick={loadAggregation}>
            Refresh
          </button>
        </div>

        <div className="metric-row">
          <div className="metric-box">
            <span>Approved PU Records</span>
            <strong>{formatNumber(data.approvedSubmissionCount)}</strong>
          </div>
          <div className="metric-box">
            <span>Total Accredited</span>
            <strong>{formatNumber(data.overall.totalAccreditedVoters)}</strong>
          </div>
          <div className="metric-box">
            <span>Total Votes Cast</span>
            <strong>{formatNumber(data.overall.totalVotesCast)}</strong>
          </div>
          <div className="metric-box">
            <span>Aggregate Validity</span>
            <strong className={data.overall.aggregateValid ? "ok" : "bad"}>
              {data.overall.aggregateValid ? "Valid" : "Invalid"}
            </strong>
          </div>
        </div>

        <div className="hash-row">
          <div>
            <small>Aggregate Hash</small>
            <code>{data.overall.aggregateHash}</code>
          </div>
        </div>

        <h3>Leading Parties</h3>
        <table className="table">
          <thead>
            <tr>
              <th>Party</th>
              <th>Votes</th>
              <th>Percentage</th>
            </tr>
          </thead>
          <tbody>
            {overallLeaders.map(([party, votes]) => {
              const percent =
                data.overall.totalValidVotes > 0
                  ? ((votes / data.overall.totalValidVotes) * 100).toFixed(2)
                  : "0.00";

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
      </section>

      <section className="card">
        <h2>Aggregation by Local Government</h2>

        {data.byLga.length === 0 ? (
          <p className="subtle">No fully approved records available yet.</p>
        ) : (
          <div className="record-list">
            {data.byLga.map((record) => {
              const leaders = partyLeaders(record.votesByParty);
              const expanded = expandedLga === record.lga;

              return (
                <div className="record-card" key={record.lga}>
                  <div className="record-head">
                    <div>
                      <h3>{record.lga}</h3>
                      <p className="subtle">
                        {record.totalPollingUnits} polling unit record(s) included
                      </p>
                    </div>
                    <strong className={record.aggregateValid ? "ok" : "bad"}>
                      {record.aggregateValid ? "Valid Aggregate" : "Invalid Aggregate"}
                    </strong>
                  </div>

                  <div className="metric-row">
                    <div className="metric-box">
                      <span>Accredited</span>
                      <strong>{formatNumber(record.totalAccreditedVoters)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Votes Cast</span>
                      <strong>{formatNumber(record.totalVotesCast)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Valid Votes</span>
                      <strong>{formatNumber(record.totalValidVotes)}</strong>
                    </div>
                    <div className="metric-box">
                      <span>Rejected</span>
                      <strong>{formatNumber(record.totalRejectedVotes)}</strong>
                    </div>
                  </div>

                  <h4>Party Ranking</h4>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Party</th>
                        <th>Votes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaders.map(([party, votes]) => (
                        <tr key={party}>
                          <td>{party}</td>
                          <td>{formatNumber(votes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <button
                    className="secondary-btn"
                    onClick={() => setExpandedLga(expanded ? null : record.lga)}
                  >
                    {expanded ? "Hide Child References" : "View Child References"}
                  </button>

                  {expanded ? (
                    <div className="details-block">
                      <h4>Child Polling Unit Inputs Used in this Aggregate</h4>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Polling Unit</th>
                            <th>LGA</th>
                            <th>Votes Cast</th>
                            <th>Validity</th>
                            <th>Record Hash</th>
                          </tr>
                        </thead>
                        <tbody>
                          {record.childRefs.map((child) => (
                            <tr key={child.submissionId}>
                              <td>{child.pollingUnitCode}</td>
                              <td>{child.lga}</td>
                              <td>{formatNumber(child.totalVotesCast)}</td>
                              <td>{child.integrityValid ? "Valid" : "Invalid"}</td>
                              <td>
                                <code>{child.recordHash}</code>
                              </td>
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