import mongoose, { Schema, Document, Model } from "mongoose";

export interface IStudent extends Document {
  studentNumber: string; // e.g. "TEC-2026-001"
  fullName: string;
  callingName: string;
  phone: string;
  whatsappPhone?: string;
  nic?: string;
  guardianName?: string;
  guardianPhone?: string;
  address?: string;
  status: "active" | "paused" | "completed" | "withdrawn";
  registrationDate: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StudentSchema = new Schema<IStudent>(
  {
    studentNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    callingName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    whatsappPhone: { type: String, trim: true },
    nic: { type: String, trim: true },
    guardianName: { type: String, trim: true },
    guardianPhone: { type: String, trim: true },
    address: { type: String, trim: true },
    status: {
      type: String,
      enum: ["active", "paused", "completed", "withdrawn"],
      default: "active",
    },
    registrationDate: { type: Date, default: Date.now },
    notes: { type: String },
  },
  { timestamps: true }
);

StudentSchema.index({ status: 1 });
StudentSchema.index({ createdAt: -1 });

export const Student: Model<IStudent> =
  mongoose.models.Student || mongoose.model<IStudent>("Student", StudentSchema);
