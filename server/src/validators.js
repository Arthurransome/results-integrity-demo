export function validateSubmission(payload) {
  const errors = [];

  if (!payload.pollingUnitCode?.trim()) errors.push("Polling unit code is required.");
  if (!payload.lga?.trim()) errors.push("Local government area is required.");

  if (payload.totalAccreditedVoters === "" || payload.totalAccreditedVoters == null) {
    errors.push("Total accredited voters is required.");
  }

  if (!payload.votesByParty || typeof payload.votesByParty !== "object") {
    errors.push("Votes by party is required.");
  }

  const accredited = Number(payload.totalAccreditedVoters || 0);
  const rejected = Number(payload.totalRejectedVotes || 0);

  if (Number.isNaN(accredited) || accredited < 0) {
    errors.push("Total accredited voters must be a valid number.");
  }

  if (Number.isNaN(rejected) || rejected < 0) {
    errors.push("Rejected votes must be a valid number.");
  }

  const parties = Object.entries(payload.votesByParty || {});
  if (!parties.length) {
    errors.push("At least one party vote entry is required.");
  }

  for (const [party, votes] of parties) {
    const numericVotes = Number(votes || 0);
    if (!party.trim()) errors.push("Party name cannot be empty.");
    if (Number.isNaN(numericVotes) || numericVotes < 0) {
      errors.push(`Votes for ${party} must be a valid number.`);
    }
  }

  const totalValidVotes = parties.reduce((sum, [, votes]) => sum + Number(votes || 0), 0);
  const totalVotesCast = totalValidVotes + rejected;

  if (totalVotesCast > accredited) {
    errors.push("Total votes cast cannot exceed total accredited voters.");
  }

  return {
    valid: errors.length === 0,
    errors,
    normalized: {
      pollingUnitCode: payload.pollingUnitCode?.trim(),
      lga: payload.lga?.trim(),
      totalAccreditedVoters: accredited,
      totalRejectedVotes: rejected,
      totalValidVotes,
      totalVotesCast,
      candidateCount: parties.filter(([, votes]) => Number(votes || 0) > 0).length,
      votesByParty: Object.fromEntries(
        parties.map(([party, votes]) => [party.trim().toUpperCase(), Number(votes || 0)])
      )
    }
  };
}