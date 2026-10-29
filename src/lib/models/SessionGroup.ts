import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISessionGroup extends Document {
  cohortId: mongoose.Types.ObjectId;
  dayOfWeek: "Saturday" | "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday";
  startTime: string; // "08:30"
  endTime: string;   // "10:30"
  teacherId: mongoose.Types.ObjectId;
  capacity: number;  // default 5 (configurable per session!)
  room: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SessionGroupSchema = new Schema<ISessionGroup>(
  {
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    dayOfWeek: {
      type: String,
      enum: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      required: true,
    },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    capacity: { type: Number, default: 5, min: 1 },
    room: { type: String, default: "Lab 01" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const SessionGroup: Model<ISessionGroup> =
  mongoose.models.SessionGroup || mongoose.model<ISessionGroup>("SessionGroup", SessionGroupSchema);
