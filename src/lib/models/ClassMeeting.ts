import mongoose, { Schema, Document, Model } from "mongoose";

export interface IClassMeeting extends Document {
  sessionGroupId: mongoose.Types.ObjectId;
  teacherId: mongoose.Types.ObjectId;
  classDate: Date; // e.g. "2026-10-24"
  lessonTopic?: string;
  notes?: string;
  isCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ClassMeetingSchema = new Schema<IClassMeeting>(
  {
    sessionGroupId: { type: Schema.Types.ObjectId, ref: "SessionGroup", required: true },
    teacherId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    classDate: { type: Date, required: true },
    lessonTopic: { type: String },
    notes: { type: String },
    isCompleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ClassMeetingSchema.index({ sessionGroupId: 1, classDate: 1 }, { unique: true });

export const ClassMeeting: Model<IClassMeeting> =
  mongoose.models.ClassMeeting ||
  mongoose.model<IClassMeeting>("ClassMeeting", ClassMeetingSchema);
