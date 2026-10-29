import mongoose, { Schema, Document, Model } from "mongoose";

export interface INotification extends Document {
  title: string;
  message: string;
  type: "payment_added" | "student_created" | "student_updated" | "general";
  actorId?: mongoose.Types.ObjectId;
  actorName: string;
  actorRole: "teacher" | "admin";
  targetId?: string;
  targetType?: "payment" | "student" | "cohort" | "certificate";
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["payment_added", "student_created", "student_updated", "general"],
      default: "general",
    },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    actorName: { type: String, required: true, default: "Teacher" },
    actorRole: { type: String, enum: ["teacher", "admin"], default: "teacher" },
    targetId: { type: String },
    targetType: { type: String },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

NotificationSchema.index({ createdAt: -1 });
NotificationSchema.index({ isRead: 1 });

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
