const API_BASE = "http://localhost:4000";

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export async function createSubmission(payload) {
  const response = await fetch(`${API_BASE}/api/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return handleResponse(response);
}

export async function fetchSubmissions() {
  const response = await fetch(`${API_BASE}/api/submissions`);
  return handleResponse(response);
}

export async function fetchAggregation() {
  const response = await fetch(`${API_BASE}/api/aggregation`);
  return handleResponse(response);
}