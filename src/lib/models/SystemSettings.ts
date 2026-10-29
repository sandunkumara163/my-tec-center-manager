import mongoose, { Schema, Document, Model } from "mongoose";

export interface ISystemSettings extends Document {
  targetCohortSize: number;
  defaultSessionCapacity: number;
  bundleCertFee: boolean;
  updatedAt: Date;
}

const SystemSettingsSchema = new Schema<ISystemSettings>(
  {
    targetCohortSize: { type: Number, default: 20 },
    defaultSessionCapacity: { type: Number, default: 5 },
    bundleCertFee: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const SystemSettings: Model<ISystemSettings> =
  mongoose.models.SystemSettings ||
  mongoose.model<ISystemSettings>("SystemSettings", SystemSettingsSchema);
