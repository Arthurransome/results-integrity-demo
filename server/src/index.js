import express from "express";
import cors from "cors";
import { readDb, writeDb } from "./db.js";
import { createHash } from "./crypto.js";
import { validateSubmission } from "./validators.js";
import { createToken, requireApprover } from "./auth.js";

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

function getSubmissionStatus(submission) {
  const tasks = submission.approvalTasks || [];
  const approvedCount = tasks.filter((task) => task.status === "approved").length;
  const rejectedCount = tasks.filter((task) => task.status === "rejected").length;
  const pendingCount = tasks.filter((task) => task.status === "pending").length;

  if (rejectedCount > 0) return "rejected";
  if (tasks.length > 0 && approvedCount === tasks.length) return "fully_approved";
  if (approvedCount > 0 && pendingCount > 0) return "partially_approved";
  return "pending";
}

function hydrateSubmission(submission) {
  const baseData = {
    pollingUnitCode: submission.pollingUnitCode,
    lga: submission.lga,
    totalAccreditedVoters: submission.totalAccreditedVoters,
    totalRejectedVotes: submission.totalRejectedVotes,
    totalValidVotes: submission.totalValidVotes,
    totalVotesCast: submission.totalVotesCast,
    candidateCount: submission.candidateCount,
    votesByParty: submission.votesByParty
  };

  const recomputedHash = createHash(baseData);
  const integrityValid = recomputedHash === submission.recordHash;

  return {
    ...submission,
    computedStatus: getSubmissionStatus(submission),
    integrityValid,
    recomputedHash
  };
}

function buildAggregation(submissions) {
  const approvedSubmissions = submissions
    .map(hydrateSubmission)
    .filter((item) => item.computedStatus === "fully_approved" && item.integrityValid);

  const overallVotesByParty = {};
  const lgaMap = {};

  for (const submission of approvedSubmissions) {
    const { lga } = submission;

    if (!lgaMap[lga]) {
      lgaMap[lga] = {
        lga,
        totalAccreditedVoters: 0,
        totalValidVotes: 0,
        totalRejectedVotes: 0,
        totalVotesCast: 0,
        totalPollingUnits: 0,
        votesByParty: {},
        childRefs: []
      };
    }

    const lgaRecord = lgaMap[lga];
    lgaRecord.totalAccreditedVoters += submission.totalAccreditedVoters;
    lgaRecord.totalValidVotes += submission.totalValidVotes;
    lgaRecord.totalRejectedVotes += submission.totalRejectedVotes;
    lgaRecord.totalVotesCast += submission.totalVotesCast;
    lgaRecord.totalPollingUnits += 1;
    lgaRecord.childRefs.push({
      submissionId: submission.id,
      pollingUnitCode: submission.pollingUnitCode,
      lga: submission.lga,
      totalVotesCast: submission.totalVotesCast,
      totalValidVotes: submission.totalValidVotes,
      recordHash: submission.recordHash,
      integrityValid: submission.integrityValid,
      votesByParty: submission.votesByParty
    });

    for (const [party, votes] of Object.entries(submission.votesByParty)) {
      lgaRecord.votesByParty[party] = (lgaRecord.votesByParty[party] || 0) + votes;
      overallVotesByParty[party] = (overallVotesByParty[party] || 0) + votes;
    }
  }

  const overall = {
    totalAccreditedVoters: approvedSubmissions.reduce((sum, item) => sum + item.totalAccreditedVoters, 0),
    totalValidVotes: approvedSubmissions.reduce((sum, item) => sum + item.totalValidVotes, 0),
    totalRejectedVotes: approvedSubmissions.reduce((sum, item) => sum + item.totalRejectedVotes, 0),
    totalVotesCast: approvedSubmissions.reduce((sum, item) => sum + item.totalVotesCast, 0),
    totalPollingUnits: approvedSubmissions.length,
    votesByParty: overallVotesByParty,
    childRefs: approvedSubmissions.map((item) => ({
      submissionId: item.id,
      pollingUnitCode: item.pollingUnitCode,
      lga: item.lga,
      totalVotesCast: item.totalVotesCast,
      totalValidVotes: item.totalValidVotes,
      recordHash: item.recordHash,
      integrityValid: item.integrityValid,
      votesByParty: item.votesByParty
    }))
  };

  const overallHash = createHash({
    totalAccreditedVoters: overall.totalAccreditedVoters,
    totalValidVotes: overall.totalValidVotes,
    totalRejectedVotes: overall.totalRejectedVotes,
    totalVotesCast: overall.totalVotesCast,
    totalPollingUnits: overall.totalPollingUnits,
    votesByParty: overall.votesByParty,
    childHashes: overall.childRefs.map((item) => item.recordHash).sort()
  });

  const lgaAggregates = Object.values(lgaMap).map((record) => {
    const aggregateHash = createHash({
      lga: record.lga,
      totalAccreditedVoters: record.totalAccreditedVoters,
      totalValidVotes: record.totalValidVotes,
      totalRejectedVotes: record.totalRejectedVotes,
      totalVotesCast: record.totalVotesCast,
      totalPollingUnits: record.totalPollingUnits,
      votesByParty: record.votesByParty,
      childHashes: record.childRefs.map((item) => item.recordHash).sort()
    });

    return {
      ...record,
      aggregateHash,
      aggregateValid: record.childRefs.every((child) => child.integrityValid)
    };
  });

  return {
    approvedSubmissionCount: approvedSubmissions.length,
    overall: {
      ...overall,
      aggregateHash: overallHash,
      aggregateValid: overall.childRefs.every((child) => child.integrityValid)
    },
    byLga: lgaAggregates
  };
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.get("/api/submissions", (req, res) => {
  const db = readDb();
  const submissions = db.submissions.map(hydrateSubmission).sort((a, b) => {
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  res.json({ submissions });
});

app.get("/api/aggregation", (req, res) => {
  const db = readDb();
  res.json(buildAggregation(db.submissions));
});

app.post("/api/submissions", (req, res) => {
  const validation = validateSubmission(req.body);

  if (!validation.valid) {
    return res.status(400).json({
      message: "Submission validation failed.",
      errors: validation.errors
    });
  }

  const db = readDb();
  const data = validation.normalized;

  const eligibleApprovers = db.users.filter(
    (user) =>
      user.role === "approver" &&
      user.pollingUnitCode === data.pollingUnitCode &&
      user.lga === data.lga
  );

  const recordHash = createHash({
    pollingUnitCode: data.pollingUnitCode,
    lga: data.lga,
    totalAccreditedVoters: data.totalAccreditedVoters,
    totalRejectedVotes: data.totalRejectedVotes,
    totalValidVotes: data.totalValidVotes,
    totalVotesCast: data.totalVotesCast,
    candidateCount: data.candidateCount,
    votesByParty: data.votesByParty
  });

  const newSubmission = {
    id: `sub_${Date.now()}`,
    pollingUnitCode: data.pollingUnitCode,
    lga: data.lga,
    totalAccreditedVoters: data.totalAccreditedVoters,
    totalRejectedVotes: data.totalRejectedVotes,
    totalValidVotes: data.totalValidVotes,
    totalVotesCast: data.totalVotesCast,
    candidateCount: data.candidateCount,
    votesByParty: data.votesByParty,
    recordHash,
    submittedBy: "INEC Official",
    createdAt: new Date().toISOString(),
    approvalTasks: eligibleApprovers.map((user) => ({
      taskId: `task_${Date.now()}_${user.id}`,
      approverId: user.id,
      approverName: user.name,
      agentId: user.agentId,
      party: user.party,
      pollingUnitCode: user.pollingUnitCode,
      status: "pending",
      actedAt: null
    }))
  };

  db.submissions.push(newSubmission);
  writeDb(db);

  res.status(201).json({
    message: "Submission created successfully.",
    submission: hydrateSubmission(newSubmission)
  });
});

app.post("/api/approver/login", (req, res) => {
  const { agentId, password } = req.body || {};
  const db = readDb();

  const user = db.users.find(
    (item) =>
      item.role === "approver" &&
      item.agentId === agentId &&
      item.password === password
  );

  if (!user) {
    return res.status(401).json({ message: "Invalid agent credentials." });
  }

  const token = createToken(user);

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      agentId: user.agentId,
      party: user.party,
      pollingUnitCode: user.pollingUnitCode,
      lga: user.lga
    }
  });
});

app.get("/api/approver/dashboard", requireApprover, (req, res) => {
  const db = readDb();

  const tasks = db.submissions
    .map(hydrateSubmission)
    .flatMap((submission) =>
      (submission.approvalTasks || [])
        .filter((task) => task.approverId === req.user.id)
        .map((task) => ({
          taskId: task.taskId,
          taskStatus: task.status,
          actedAt: task.actedAt,
          party: task.party,
          submission: {
            id: submission.id,
            pollingUnitCode: submission.pollingUnitCode,
            lga: submission.lga,
            totalAccreditedVoters: submission.totalAccreditedVoters,
            totalRejectedVotes: submission.totalRejectedVotes,
            totalValidVotes: submission.totalValidVotes,
            totalVotesCast: submission.totalVotesCast,
            candidateCount: submission.candidateCount,
            votesByParty: submission.votesByParty,
            recordHash: submission.recordHash,
            integrityValid: submission.integrityValid,
            createdAt: submission.createdAt,
            computedStatus: submission.computedStatus
          }
        }))
    )
    .sort((a, b) => new Date(b.submission.createdAt) - new Date(a.submission.createdAt));

  res.json({
    approver: {
      id: req.user.id,
      name: req.user.name,
      agentId: req.user.agentId,
      party: req.user.party,
      pollingUnitCode: req.user.pollingUnitCode,
      lga: req.user.lga
    },
    tasks
  });
});

app.post("/api/approver/tasks/:taskId/approve", requireApprover, (req, res) => {
  const { taskId } = req.params;
  const db = readDb();

  let updatedSubmission = null;

  for (const submission of db.submissions) {
    const task = submission.approvalTasks?.find((item) => item.taskId === taskId);
    if (!task) continue;

    if (task.approverId !== req.user.id) {
      return res.status(403).json({ message: "You cannot approve another polling unit's task." });
    }

    task.status = "approved";
    task.actedAt = new Date().toISOString();
    updatedSubmission = submission;
    break;
  }

  if (!updatedSubmission) {
    return res.status(404).json({ message: "Approval task not found." });
  }

  writeDb(db);

  res.json({
    message: "Submission approved successfully.",
    submission: hydrateSubmission(updatedSubmission)
  });
});

app.post("/api/approver/tasks/:taskId/reject", requireApprover, (req, res) => {
  const { taskId } = req.params;
  const db = readDb();

  let updatedSubmission = null;

  for (const submission of db.submissions) {
    const task = submission.approvalTasks?.find((item) => item.taskId === taskId);
    if (!task) continue;

    if (task.approverId !== req.user.id) {
      return res.status(403).json({ message: "You cannot reject another polling unit's task." });
    }

    task.status = "rejected";
    task.actedAt = new Date().toISOString();
    updatedSubmission = submission;
    break;
  }

  if (!updatedSubmission) {
    return res.status(404).json({ message: "Approval task not found." });
  }

  writeDb(db);

  res.json({
    message: "Submission rejected successfully.",
    submission: hydrateSubmission(updatedSubmission)
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});