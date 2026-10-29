import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAttendance extends Document {
  classMeetingId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  status: "present" | "absent" | "late" | "excused";
  markedBy: mongoose.Types.ObjectId;
  markedAt: Date;
  remarks?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    classMeetingId: { type: Schema.Types.ObjectId, ref: "ClassMeeting", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    status: {
      type: String,
      enum: ["present", "absent", "late", "excused"],
      default: "present",
    },
    markedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    markedAt: { type: Date, default: Date.now },
    remarks: { type: String },
  },
  { timestamps: true }
);

// Prevent duplicate attendance for the same student in the same class meeting
AttendanceSchema.index({ classMeetingId: 1, studentId: 1 }, { unique: true });
AttendanceSchema.index({ status: 1 });
AttendanceSchema.index({ markedAt: -1 });

export const Attendance: Model<IAttendance> =
  mongoose.models.Attendance || mongoose.model<IAttendance>("Attendance", AttendanceSchema);
