import { Request, Response } from "express";
import mongoose from "mongoose";
import Cart from "../models/Cart";
import Product from "../models/Product";

/**
 * @desc    Add item to cart with strict stock validation
 * @route   POST /api/cart/add
 * @access  Private (Needs User ID)
 */
export const addToCart = async (req: Request, res: Response): Promise<void> => {
  try {
    // 1. Get userId securely from the authenticated token
    const userId = (req as any).user?._id;
    const { productId, variantId, quantity } = req.body;

    if (!userId) {
      res.status(401).json({ message: "Not authorized." });
      return;
    }

    if (!productId || !variantId || !quantity) {
      res.status(400).json({ message: "Missing product or quantity data." });
      return;
    }

    if (quantity <= 0) {
      res.status(400).json({ message: "Quantity must be at least 1." });
      return;
    }

    // 2. Fetch the Product and locate the specific variant
    const product = await Product.findById(productId);
    if (!product) {
      res.status(404).json({ message: "Product not found." });
      return;
    }

    // Find the specific packaging/variant the user selected
    const variant = product.variants.find(
      (v) => v._id && v._id.toString() === variantId,
    );

    if (!variant) {
      res.status(404).json({ message: "Specific product variant not found." });
      return;
    }

    // ==========================================
    // 3. STRICT STOCK VALIDATION (The Core Requirement)
    // ==========================================

    // Rule A: Zero-Quantity Check
    if (variant.stockQty === 0 || !variant.isAvailable) {
      res.status(400).json({
        message: `Sorry, this specific size of ${product.name} is completely out of stock.`,
      });
      return;
    }

    // Rule B: Limit Check (Cannot add more than what exists)
    if (quantity > variant.stockQty) {
      res.status(400).json({
        message: `We only have ${variant.stockQty} ${variant.unit}s of this size left in stock.`,
      });
      return;
    }

    // ==========================================
    // 4. Cart Management Logic
    // ==========================================

    // Find the user's existing cart, or create a new one
    let cart = await Cart.findOne({ userId });

    if (!cart) {
      // Create brand new cart
      cart = new Cart({
        userId,
        items: [{ productId, variantId, selectedQty: quantity }],
      });
    } else {
      // Cart exists: check if this exact variant is already in the cart
      const itemIndex = cart.items.findIndex(
        (item) => item.variantId.toString() === variantId,
      );

      if (itemIndex > -1) {
        // Item exists, calculate the NEW total quantity
        const existingItem = cart.items[itemIndex]!;
        const newTotalQty = existingItem.selectedQty + quantity;

        // Rule C: Re-validate stock against the COMBINED quantity
        if (newTotalQty > variant.stockQty) {
          res.status(400).json({
            message: `Adding this would exceed our stock. You already have ${existingItem.selectedQty} in your cart, and we only have ${variant.stockQty} left.`,
          });
          return;
        }

        // Update the quantity if valid
        existingItem.selectedQty = newTotalQty;
      } else {
        // Item does not exist in cart, push it as a new entry
        cart.items.push({
          productId: new mongoose.Types.ObjectId(productId),
          variantId: new mongoose.Types.ObjectId(variantId),
          selectedQty: quantity,
        });
      }
    }

    await cart.save();
    res.status(200).json(cart);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Cart Error: ${error.message}`);
    }
    res.status(500).json({ message: "Server error while updating cart." });
  }
};

/**
 * @desc    Generate Invoice / Fetch Cart Totals
 * @route   GET /api/cart/invoice
 * @access  Private
 */
export const generateCartInvoice = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    // 1. Get userId securely from the token and cast to string for Mongoose
    const userId = (req as any).user?._id?.toString();

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      res.status(400).json({ message: "Invalid or missing User ID." });
      return;
    }

    const invoiceReport = await Cart.aggregate([
      {
        $match: { userId: new mongoose.Types.ObjectId(userId) },
      },
      {
        $unwind: "$items",
      },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "productMaster",
        },
      },
      {
        $unwind: "$productMaster",
      },
      {
        $addFields: {
          matchedVariant: {
            $filter: {
              input: "$productMaster.variants",
              as: "variant",
              cond: { $eq: ["$$variant._id", "$items.variantId"] },
            },
          },
        },
      },
      {
        $unwind: "$matchedVariant",
      },
      {
        $project: {
          _id: 0,
          productId: "$productMaster._id",
          variantId: "$matchedVariant._id",
          productName: "$productMaster.name",
          sku: "$matchedVariant.sku",
          purchasedUnit: "$matchedVariant.unit",
          quantity: "$items.selectedQty",
          unitPrice: "$matchedVariant.price",
          mainImage: "$productMaster.mainImage", // Added mainImage so the UI can display photos in the cart!
          subTotal: {
            $multiply: ["$matchedVariant.price", "$items.selectedQty"],
          },
        },
      },
      {
        $group: {
          _id: "$userId",
          invoiceItems: { $push: "$$ROOT" },
          grandTotal: { $sum: "$subTotal" },
          totalItemsPurchased: { $sum: "$quantity" },
        },
      },
    ]);

    // If the array is empty, send an empty invoice instead of a 404 error
    // so the frontend knows the user just has an empty cart.
    if (!invoiceReport || invoiceReport.length === 0) {
      res
        .status(200)
        .json({ invoiceItems: [], grandTotal: 0, totalItemsPurchased: 0 });
      return;
    }

    res.status(200).json(invoiceReport[0]);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Invoice Generation Error: ${error.message}`);
    }
    res
      .status(500)
      .json({ message: "Server error while generating invoice report." });
  }
};

/**
 * @desc    Remove an item entirely from the cart
 * @route   DELETE /api/cart/remove/:variantId
 * @access  Private
 */
export const removeFromCart = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req as any).user?._id;
    const variantIdToRemove = req.params.variantId;

    if (!userId) {
      res.status(401).json({ message: "Not authorized." });
      return;
    }

    const cart = await Cart.findOne({ userId });

    if (cart) {
      // Filter out the specific variant the user wants to delete
      cart.items = cart.items.filter(
        (item) => item.variantId.toString() !== variantIdToRemove,
      ) as any;

      await cart.save();
      res.status(200).json({ message: "Item removed from cart." });
    } else {
      res.status(404).json({ message: "Cart not found." });
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Remove from Cart Error: ${error.message}`);
    }
    res.status(500).json({ message: "Server error removing item from cart." });
  }
};
/**
 * @desc    Decrease item quantity by 1
 * @route   PUT /api/cart/decrease/:variantId
 * @access  Private
 */
export const decreaseCartItem = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = (req as any).user?._id;
    const { variantId } = req.params;

    if (!userId) {
      res.status(401).json({ message: "Not authorized." });
      return;
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      res.status(404).json({ message: "Cart not found." });
      return;
    }

    const itemIndex = cart.items.findIndex(
      (item) => item.variantId.toString() === variantId,
    );

    if (itemIndex > -1) {
      // FIX: Extract the item and add the "!" to guarantee to TypeScript that it exists
      const targetItem = cart.items[itemIndex]!;

      if (targetItem.selectedQty > 1) {
        // Decrease quantity by 1
        targetItem.selectedQty -= 1;
      } else {
        // If it was already at 1, completely remove the item
        cart.items = cart.items.filter(
          (item) => item.variantId.toString() !== variantId,
        ) as any;
      }
      await cart.save();
      res.status(200).json({ message: "Cart updated." });
    } else {
      res.status(404).json({ message: "Item not found in cart." });
    }
  } catch (error) {
    res.status(500).json({ message: "Server error updating cart." });
  }
};
