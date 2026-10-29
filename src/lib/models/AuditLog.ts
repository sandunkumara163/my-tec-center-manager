import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAuditLog extends Document {
  userId: mongoose.Types.ObjectId;
  userName: string;
  userRole: "admin" | "teacher";
  action: "create" | "update" | "reverse" | "delete" | "login";
  targetCollection: string;
  targetId?: mongoose.Types.ObjectId;
  details?: string;
  timestamp: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    userName: { type: String, required: true },
    userRole: { type: String, enum: ["admin", "teacher"], required: true },
    action: {
      type: String,
      enum: ["create", "update", "reverse", "delete", "login"],
      required: true,
    },
    targetCollection: { type: String, required: true },
    targetId: { type: Schema.Types.ObjectId },
    details: { type: String },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
