import mongoose, { Schema, Document, Model } from "mongoose";

export interface ICourse extends Document {
  title: string;
  code: string;
  description?: string;
  defaultFeeMinorUnits: number;
  defaultCertificationFeeMinorUnits: number;
  durationWeeks: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CourseSchema = new Schema<ICourse>(
  {
    title: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String },
    defaultFeeMinorUnits: { type: Number, required: true, default: 30000 },
    defaultCertificationFeeMinorUnits: { type: Number, required: true, default: 2500 },
    durationWeeks: { type: Number, required: true, default: 16 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Course: Model<ICourse> =
  mongoose.models.Course || mongoose.model<ICourse>("Course", CourseSchema);
