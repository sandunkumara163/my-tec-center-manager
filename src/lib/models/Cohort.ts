import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICohort extends Document {
  courseId: mongoose.Types.ObjectId;
  cohortCode: string; // e.g. "DIT-2026-B1"
  startDate: Date;
  endDate?: Date;
  targetIntake: number; // default: 20
  status: "planning" | "active" | "completed" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const CohortSchema = new Schema<ICohort>(
  {
    courseId: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    cohortCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    targetIntake: { type: Number, default: 20 },
    status: {
      type: String,
      enum: ["planning", "active", "completed", "archived"],
      default: "active",
    },
  },
  { timestamps: true }
);

export const Cohort: Model<ICohort> =
  mongoose.models.Cohort || mongoose.model<ICohort>("Cohort", CohortSchema);
