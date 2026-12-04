import mongoose, { Schema, Document } from 'mongoose';

export interface IPushToken extends Document {
  token: string;
  platform: 'android' | 'ios' | 'web';
  userId?: string | null;
  role: 'customer' | 'admin';
  active: boolean;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PushTokenSchema = new Schema<IPushToken>(
  {
    token: { type: String, required: true, unique: true, index: true },
    platform: { type: String, enum: ['android', 'ios', 'web'], default: 'android' },
    userId: { type: String, default: null, index: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer', index: true },
    active: { type: Boolean, default: true, index: true },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PushToken =
  mongoose.models.PushToken || mongoose.model<IPushToken>('PushToken', PushTokenSchema);
