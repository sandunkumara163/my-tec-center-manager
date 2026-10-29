import mongoose, { Schema, Document, Model } from "mongoose";

export interface IExamResult extends Document {
  examId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  marksObtained?: number;
  status: "pending" | "pass" | "fail";
  remarks?: string;
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExamResultSchema = new Schema<IExamResult>(
  {
    examId: { type: Schema.Types.ObjectId, ref: "Exam", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    marksObtained: { type: Number, min: 0, max: 100 },
    status: {
      type: String,
      enum: ["pending", "pass", "fail"],
      default: "pending",
    },
    remarks: { type: String },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ExamResultSchema.index({ examId: 1, studentId: 1 }, { unique: true });
ExamResultSchema.index({ status: 1 });

export const ExamResult: Model<IExamResult> =
  mongoose.models.ExamResult || mongoose.model<IExamResult>("ExamResult", ExamResultSchema);
