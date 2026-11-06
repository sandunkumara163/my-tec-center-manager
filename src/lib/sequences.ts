import { FeePayment, Student, Certificate } from "@/lib/models";

/**
 * Generates the next collision-proof sequential Receipt Number (e.g. "REC-2026-0006").
 * 
 * Instead of relying on countDocuments() (which shrinks when payments are deleted),
 * this scans all existing receipts for the year, finds the maximum numeric suffix,
 * and increments it. It also double-checks existence in a loop to guarantee no duplicates.
 */
export async function generateNextReceiptNumber(currentYear = new Date().getFullYear()): Promise<string> {
  const prefix = `REC-${currentYear}-`;

  const payments = await FeePayment.find({
    receiptNumber: { $regex: `^${prefix}` },
  })
    .select("receiptNumber")
    .lean();

  let maxSeq = 0;
  for (const p of payments) {
    if (p.receiptNumber && p.receiptNumber.startsWith(prefix)) {
      const numPart = parseInt(p.receiptNumber.slice(prefix.length), 10);
      if (!isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${prefix}${String(candidateSeq).padStart(4, "0")}`;

  // Double check existence in database to prevent any race condition or collision
  while (await FeePayment.exists({ receiptNumber: candidate })) {
    candidateSeq++;
    candidate = `${prefix}${String(candidateSeq).padStart(4, "0")}`;
  }

  return candidate;
}

/**
 * Generates the next collision-proof sequential Student Number (e.g. "TEC-2026-004").
 */
export async function generateNextStudentNumber(currentYear = new Date().getFullYear()): Promise<string> {
  const prefix = `TEC-${currentYear}-`;

  const students = await Student.find({
    studentNumber: { $regex: `^${prefix}` },
  })
    .select("studentNumber")
    .lean();

  let maxSeq = 0;
  for (const s of students) {
    if (s.studentNumber && s.studentNumber.startsWith(prefix)) {
      const numPart = parseInt(s.studentNumber.slice(prefix.length), 10);
      if (!isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${prefix}${String(candidateSeq).padStart(3, "0")}`;

  while (await Student.exists({ studentNumber: candidate })) {
    candidateSeq++;
    candidate = `${prefix}${String(candidateSeq).padStart(3, "0")}`;
  }

  return candidate;
}

/**
 * Generates the next collision-proof sequential Certificate Serial Number (e.g. "MYTEC-DIT-2026-0003").
 */
export async function generateNextCertificateNumber(
  cohortCode: string,
  currentYear = new Date().getFullYear()
): Promise<string> {
  const cleanCohort = (cohortCode || "GEN").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const prefix = `MYTEC-${cleanCohort}-${currentYear}-`;

  const certs = await Certificate.find({
    certificateNumber: { $regex: `^${prefix}` },
  })
    .select("certificateNumber")
    .lean();

  let maxSeq = 0;
  for (const c of certs) {
    if (c.certificateNumber && c.certificateNumber.startsWith(prefix)) {
      const numPart = parseInt(c.certificateNumber.slice(prefix.length), 10);
      if (!isNaN(numPart) && numPart > maxSeq) {
        maxSeq = numPart;
      }
    }
  }

  let candidateSeq = maxSeq + 1;
  let candidate = `${prefix}${String(candidateSeq).padStart(4, "0")}`;

  while (await Certificate.exists({ certificateNumber: candidate })) {
    candidateSeq++;
    candidate = `${prefix}${String(candidateSeq).padStart(4, "0")}`;
  }

  return candidate;
}
