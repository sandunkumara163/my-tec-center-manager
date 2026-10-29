import mongoose, { Schema, Document, Model } from "mongoose";

export interface ITeacherPayment extends Document {
  teacherId: mongoose.Types.ObjectId;
  periodDescription: string;
  amount: number;
  paymentDate: Date;
  paymentMethod: "cash" | "bank_transfer" | "cheque";
  referenceNumber?: string;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TeacherPaymentSchema = new Schema<ITeacherPayment>(
  {
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    periodDescription: { type: String, required: true },
    amount: { type: Number, required: true, min: 1 },
    paymentDate: { type: Date, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "cheque"],
      default: "bank_transfer",
    },
    referenceNumber: { type: String, trim: true },
    notes: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

TeacherPaymentSchema.index({ paymentDate: -1 });
TeacherPaymentSchema.index({ teacherId: 1 });

export const TeacherPayment: Model<ITeacherPayment> =
  mongoose.models.TeacherPayment ||
  mongoose.model<ITeacherPayment>("TeacherPayment", TeacherPaymentSchema);
