import crypto from "crypto";
import { readDb } from "./db.js";

const SECRET = "demo-election-secret";

function sign(value) {
  return crypto.createHmac("sha256", SECRET).update(value).digest("hex");
}

export function createToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      agentId: user.agentId,
      role: user.role
    })
  ).toString("base64url");

  const signature = sign(payload);
  return `${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return null;

  const [payload, signature] = token.split(".");
  if (sign(payload) !== signature) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    const db = readDb();
    return db.users.find((user) => user.id === decoded.id) || null;
  } catch {
    return null;
  }
}

export function requireApprover(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  const user = verifyToken(token);

  if (!user || user.role !== "approver") {
    return res.status(401).json({ message: "Unauthorized approver access." });
  }

  req.user = user;
  next();
}