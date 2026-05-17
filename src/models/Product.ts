import mongoose, { Document, Schema, Types } from "mongoose";

// 1. Interfaces
export interface IVariant {
  _id?: Types.ObjectId;
  sku: string;
  price: number;
  stockQty: number;
  weightFraction: {
    numerator: number;
    denominator: number;
  };
  unit: "gram" | "kg" | "lb" | "oz";
  isAvailable: boolean;
}

export interface IProduct extends Document {
  name: string;
  description?: string;
  categoryId: Types.ObjectId;
  isOrganic: boolean;
  mainImage: string;
  variants: IVariant[];
}

// 2. Schemas
const productVariantSchema = new Schema<IVariant>({
  sku: { type: String, required: true },
  price: { type: Number, required: true },
  stockQty: { type: Number, required: true, min: 0 },
  weightFraction: {
    numerator: { type: Number, required: true },
    denominator: { type: Number, required: true },
  },
  unit: { type: String, enum: ["gram", "kg", "lb", "oz"], default: "gram" },
  isAvailable: { type: Boolean, default: true },
});

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    isOrganic: { type: Boolean, default: false },
    mainImage: { type: String, required: true },
    variants: [productVariantSchema],
  },
  { timestamps: true },
);

// 3. Export Model
export default mongoose.model<IProduct>("Product", productSchema);
