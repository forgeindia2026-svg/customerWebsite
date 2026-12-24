import mongoose, { Schema, Document } from 'mongoose';

export interface IVideoReel extends Document {
  title: string;
  description?: string;
  videoUrl: string;
  category: string;
  isActive: boolean;
  likes: number;
  views: number;
  createdAt: Date;
  updatedAt: Date;
}

const VideoReelSchema = new Schema<IVideoReel>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    videoUrl: { type: String, required: true, trim: true },
    category: { type: String, default: 'General', trim: true },
    isActive: { type: Boolean, default: true },
    likes: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model<IVideoReel>('VideoReel', VideoReelSchema);
