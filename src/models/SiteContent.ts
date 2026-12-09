import mongoose, { Document, Schema } from "mongoose";

export interface ISiteContent extends Document {
  key: string;
  data: Record<string, any>;
  updatedBy?: string;
  updatedAt: Date;
  createdAt: Date;
}

const siteContentSchema = new Schema<ISiteContent>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    data: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    updatedBy: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model<ISiteContent>("SiteContent", siteContentSchema);
