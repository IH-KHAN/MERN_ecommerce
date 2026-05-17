import mongoose, { Document, Schema, Types } from "mongoose";

// 1. Interfaces
export interface IOrderItem {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;

  // -- Data Snapshots (Preserved exactly as they were at checkout) --
  name: string; // e.g., "Premium Cashews"
  sku: string; // e.g., "CASHEW-500G"
  priceAtPurchase: number; // e.g., 15.99
  purchasedUnit: string; // e.g., "gram"
  quantity: number; // e.g., 2
}

export interface IOrder extends Document {
  userId: Types.ObjectId;
  items: IOrderItem[];
  totalAmount: number;
  status: "Pending" | "Processing" | "Shipped" | "Delivered";

  // FIX: Updated from string to a structured object
  shippingAddress: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    email: string;
    phone: string;
  };

  createdAt: Date;
  updatedAt: Date;
}

// 2. Schemas
const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, required: true },

    // Snapshots
    name: { type: String, required: true },
    sku: { type: String, required: true },
    priceAtPurchase: { type: Number, required: true },
    purchasedUnit: { type: String, required: true },
    quantity: { type: Number, required: true },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    items: [orderItemSchema],
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["Pending", "Processing", "Shipped", "Delivered"],
      default: "Pending",
    },
    // FIX: Updated to match the structured object sent from the frontend
    shippingAddress: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, required: true },
      country: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
    },
  },
  { timestamps: true },
);

// 3. Export Model
export default mongoose.model<IOrder>("Order", orderSchema);
