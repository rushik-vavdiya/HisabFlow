import mongoose from "mongoose";

export const CONTACT_TOPICS = ["general", "sales", "support", "billing"];

// Messages sent from the public contact page
const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    topic: { type: String, enum: CONTACT_TOPICS, default: "general" },
    message: { type: String, required: true, trim: true },
    isResolved: { type: Boolean, default: false },
  },
  { timestamps: true }
);
contactMessageSchema.index({ createdAt: -1 });

export const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
