import mongoose, { Document, Schema } from "mongoose";

export interface IWebsiteSection extends Document {
  sectionKey: string;
  label: string;
  data: Record<string, any>;
  isPublished: boolean;
  updatedBy?: string;
  updatedAt: Date;
  createdAt: Date;
}

const websiteSectionSchema = new Schema<IWebsiteSection>(
  {
    sectionKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    data: {
      type: Schema.Types.Mixed,
      required: true,
      default: {},
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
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

export default mongoose.model<IWebsiteSection>("WebsiteSection", websiteSectionSchema);
