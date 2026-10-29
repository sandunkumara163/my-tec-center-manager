import mongoose, { Schema, Document, Model } from "mongoose";

export interface IEnrollment extends Document {
  studentId: mongoose.Types.ObjectId;
  cohortId: mongoose.Types.ObjectId;
  sessionGroupId: mongoose.Types.ObjectId;
  enrollmentDate: Date;
  status: "active" | "paused" | "completed" | "dropped";
  courseFullFee: number;
  certificationFee: number;
  isCertFeeIncludedInBalance: boolean;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EnrollmentSchema = new Schema<IEnrollment>(
  {
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    sessionGroupId: { type: Schema.Types.ObjectId, ref: "SessionGroup", required: true },
    enrollmentDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ["active", "paused", "completed", "dropped"],
      default: "active",
    },
    courseFullFee: { type: Number, required: true },
    certificationFee: { type: Number, required: true, default: 2500 },
    isCertFeeIncludedInBalance: { type: Boolean, default: false },
    notes: { type: String },
  },
  { timestamps: true }
);

// Prevent duplicate active enrollment of the same student in the same cohort
EnrollmentSchema.index({ studentId: 1, cohortId: 1 }, { unique: true });
EnrollmentSchema.index({ sessionGroupId: 1 });
EnrollmentSchema.index({ cohortId: 1 });
EnrollmentSchema.index({ status: 1 });

export const Enrollment: Model<IEnrollment> =
  mongoose.models.Enrollment || mongoose.model<IEnrollment>("Enrollment", EnrollmentSchema);
