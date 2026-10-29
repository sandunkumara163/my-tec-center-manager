import mongoose, { Schema, Document, Model } from "mongoose";

export interface IExpense extends Document {
  category: "electricity" | "internet" | "rent" | "supplies" | "equipment" | "maintenance" | "other";
  title: string;
  amount: number;
  expenseDate: Date;
  vendorName?: string;
  paymentMethod: "cash" | "bank_transfer" | "card";
  receiptReference?: string;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    category: {
      type: String,
      enum: ["electricity", "internet", "rent", "supplies", "equipment", "maintenance", "other"],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    expenseDate: { type: Date, default: Date.now },
    vendorName: { type: String, trim: true },
    paymentMethod: {
      type: String,
      enum: ["cash", "bank_transfer", "card"],
      default: "cash",
    },
    receiptReference: { type: String, trim: true },
    notes: { type: String },
    recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

ExpenseSchema.index({ expenseDate: -1 });
ExpenseSchema.index({ category: 1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>("Expense", ExpenseSchema);
