const API_BASE = "http://localhost:4000";

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Request failed.");
  }

  return data;
}

export async function loginApprover(payload) {
  const response = await fetch(`${API_BASE}/api/approver/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  return handleResponse(response);
}

export async function fetchDashboard(token) {
  const response = await fetch(`${API_BASE}/api/approver/dashboard`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return handleResponse(response);
}

export async function approveTask(token, taskId) {
  const response = await fetch(`${API_BASE}/api/approver/tasks/${taskId}/approve`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return handleResponse(response);
}

export async function rejectTask(token, taskId) {
  const response = await fetch(`${API_BASE}/api/approver/tasks/${taskId}/reject`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  return handleResponse(response);
}