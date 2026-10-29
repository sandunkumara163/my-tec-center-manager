import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICertificate extends Document {
  studentId: mongoose.Types.ObjectId;
  cohortId: mongoose.Types.ObjectId;
  certificateNumber?: string;
  status: "not_eligible" | "eligible" | "prepared" | "issued" | "reprint_requested";
  issueDate?: Date;
  eligibilityCheck: {
    examPassed: boolean;
    courseFeeSettled: boolean;
    certFeePaid: boolean;
  };
  issuedBy?: mongoose.Types.ObjectId;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CertificateSchema = new Schema<ICertificate>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    certificateNumber: { type: String, unique: true, sparse: true, trim: true },
    status: {
      type: String,
      enum: ["not_eligible", "eligible", "prepared", "issued", "reprint_requested"],
      default: "not_eligible",
    },
    issueDate: { type: Date },
    eligibilityCheck: {
      examPassed: { type: Boolean, default: false },
      courseFeeSettled: { type: Boolean, default: false },
      certFeePaid: { type: Boolean, default: false },
    },
    issuedBy: { type: Schema.Types.ObjectId, ref: "User" },
    remarks: { type: String },
  },
  { timestamps: true }
);

CertificateSchema.index({ studentId: 1, cohortId: 1 }, { unique: true });
CertificateSchema.index({ status: 1 });

export const Certificate: Model<ICertificate> =
  mongoose.models.Certificate ||
  mongoose.model<ICertificate>("Certificate", CertificateSchema);
