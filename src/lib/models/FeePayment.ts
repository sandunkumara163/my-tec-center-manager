import mongoose, { Schema, Document, Model } from "mongoose";

export interface IFeePayment extends Document {
  receiptNumber: string; // unique, e.g. "REC-2026-0001"
  studentId: mongoose.Types.ObjectId;
  enrollmentId: mongoose.Types.ObjectId;
  paymentType: "down_payment" | "monthly_payment" | "certification_payment" | "other";
  targetMonth?: string; // "YYYY-MM"
  amount: number; // Integer minor units / rupees
  paymentDate: Date;
  paymentMethod: "cash" | "bank_transfer" | "card" | "slip";
  referenceNumber?: string;
  notes?: string;
  recordedBy: {
    userId: mongoose.Types.ObjectId;
    userName: string;
    role: "admin" | "teacher";
  };
  status: "valid" | "reversed";
  reversalReason?: string;
  reversedBy?: mongoose.Types.ObjectId;
  reversedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FeePaymentSchema = new Schema<IFeePayment>(
  {
    receiptNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
    enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment", required: true },
    paymentType: {
      type: String,
      enum: ["down_payment", "monthly_payment", "certification_payment", "other"],
      required: true,
    },
    targetMonth: { type: String },
    amount: { type: Number, required: true, min: 1 },
    paymentDate: { type: Date, default: Date.now },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "card", "slip"],
      default: "cash",
    },
    referenceNumber: { type: String, trim: true },
    notes: { type: String },
    recordedBy: {
      userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
      userName: { type: String, required: true },
      role: { type: String, enum: ["admin", "teacher"], required: true },
    },
    status: { type: String, enum: ["valid", "reversed"], default: "valid" },
    reversalReason: { type: String },
    reversedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reversedAt: { type: Date },
  },
  { timestamps: true }
);

FeePaymentSchema.index({ studentId: 1 });
FeePaymentSchema.index({ status: 1 });
FeePaymentSchema.index({ paymentDate: -1 });

export const FeePayment: Model<IFeePayment> =
  mongoose.models.FeePayment || mongoose.model<IFeePayment>("FeePayment", FeePaymentSchema);
