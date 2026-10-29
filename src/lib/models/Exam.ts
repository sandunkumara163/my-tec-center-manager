import mongoose, { Schema, Document, Model } from "mongoose";

export interface IExam extends Document {
  cohortId: mongoose.Types.ObjectId;
  title: string;
  examDate: Date;
  maxMarks: number;
  passMarks: number;
  createdAt: Date;
  updatedAt: Date;
}

const ExamSchema = new Schema<IExam>(
  {
    cohortId: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    title: { type: String, required: true },
    examDate: { type: Date, required: true },
    maxMarks: { type: Number, default: 100 },
    passMarks: { type: Number, default: 50 },
  },
  { timestamps: true }
);

ExamSchema.index({ cohortId: 1 });
ExamSchema.index({ examDate: -1 });

export const Exam: Model<IExam> =
  mongoose.models.Exam || mongoose.model<IExam>("Exam", ExamSchema);
