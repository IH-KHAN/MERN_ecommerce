import mongoose, { Document, Schema, Types } from "mongoose";

// 1. Interfaces
export interface ICartItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId; // Crucial: Points to the specific sub-document (e.g., the 500g bag)
  selectedQty: number;
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

// 2. Schemas
const cartItemSchema = new Schema<ICartItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    selectedQty: { type: Number, required: true, min: 1 },
  },
  { _id: false },
); // Disable _id for sub-documents to keep the cart clean

const cartSchema = new Schema<ICart>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: [cartItemSchema],
  },
  { timestamps: true },
);

// 3. Export Model
export default mongoose.model<ICart>("Cart", cartSchema);
