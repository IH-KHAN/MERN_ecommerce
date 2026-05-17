import { Request, Response } from "express";
import Order from "../models/Order";
import Product from "../models/Product";
import { sendInvoiceEmail } from "../utils/sendEmail";

/**
 * @desc    Checkout and create a new order
 * @route   POST /api/orders/checkout
 * @access  Private
 */
export const createOrder = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.user?._id;
    // 1. Pull orderItems directly from the frontend payload
    const { orderItems, shippingAddress, paymentMethod } = req.body;

    if (!userId) {
      res.status(401).json({ message: "User not authenticated." });
      return;
    }

    if (
      !shippingAddress ||
      !shippingAddress.street ||
      !shippingAddress.email ||
      !shippingAddress.phone
    ) {
      res.status(400).json({
        message:
          "Incomplete shipping address. Please ensure all fields are filled.",
      });
      return;
    }

    if (!orderItems || orderItems.length === 0) {
      res.status(400).json({ message: "No items in the order." });
      return;
    }

    // 2. Validate Stock & Calculate Prices Securely using the Product DB
    const verifiedOrderItems = [];
    let grandTotal = 0;

    for (const item of orderItems) {
      // Find the actual product in the database (frontend sends product ID as _id)
      const product = await Product.findById(item._id);

      if (!product) {
        res.status(404).json({ message: `Product not found: ${item.name}` });
        return;
      }

      // Find the specific variant using the SKU from the frontend
      const matchedVariant = product.variants.find((v) => v.sku === item.sku);

      if (!matchedVariant) {
        res
          .status(404)
          .json({ message: `Variant not found for: ${item.name}` });
        return;
      }

      // Check if they are trying to buy more than we have
      if (item.qty > matchedVariant.stockQty) {
        res.status(400).json({
          message: `Out of stock. We only have ${matchedVariant.stockQty} of ${item.name} (${item.sku}) left.`,
        });
        return;
      }

      // Add to our verified list using the DB price, not the frontend price
      verifiedOrderItems.push({
        productId: product._id,
        variantId: matchedVariant._id,
        name: product.name,
        sku: matchedVariant.sku,
        priceAtPurchase: matchedVariant.price,
        purchasedUnit: matchedVariant.unit,
        quantity: item.qty,
        // Store current stock temporarily for the socket emission later
        currentStock: matchedVariant.stockQty,
      });

      grandTotal += matchedVariant.price * item.qty;
    }

    // 3. Create the Order Snapshot
    const order = new Order({
      userId,
      items: verifiedOrderItems,
      totalAmount: grandTotal,
      shippingAddress,
      paymentMethod: paymentMethod || "COD",
      status: "Pending",
    });

    const createdOrder = await order.save();
    // 🚀 NEW: Fire off the email asynchronously!
    // Notice we don't 'await' it. This lets the server immediately send the
    // success response to the user's browser without making them wait for Gmail's servers.
    sendInvoiceEmail(createdOrder);

    // 4. Deduct Inventory from Products
    for (const item of verifiedOrderItems) {
      await Product.updateOne(
        {
          _id: item.productId!, // <-- Added '!'
          "variants._id": item.variantId!, // <-- Added '!'
        },
        {
          $inc: { "variants.$.stockQty": -item.quantity },
        },
      );
    }

    // 5. Emit Real-Time Socket Updates
    const io = req.app.get("socketio");
    if (io) {
      verifiedOrderItems.forEach((item) => {
        io.emit("inventory_updated", {
          productId: item.productId,
          variantId: item.variantId,
          newStockQty: item.currentStock - item.quantity,
        });
      });
    }

    // Return success
    res.status(201).json(createdOrder);
  } catch (error) {
    console.error("🛑 FULL CHECKOUT ERROR:", error);
    res.status(500).json({ message: "Server error during checkout process." });
  }
};

/**
 * @desc    Get order by ID
 * @route   GET /api/orders/:id
 * @access  Private
 */
export const getOrderById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const order = await Order.findById(req.params.id).populate(
      "userId",
      "name email",
    );

    if (order) {
      res.status(200).json(order);
    } else {
      res.status(404).json({ message: "Order not found" });
    }
  } catch (error) {
    res.status(500).json({ message: "Server Error fetching order" });
  }
};

/**
 * @desc    Get all orders (Admin only)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
export const getOrders = async (req: Request, res: Response): Promise<void> => {
  try {
    const orders = await Order.find({})
      .populate("userId", "name")
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (error) {
    console.error("Fetch Orders Error:", error);
    res.status(500).json({ message: "Server Error fetching all orders" });
  }
};

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
export const updateOrderStatus = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (order) {
      order.status = status;
      const updatedOrder = await order.save();
      res.status(200).json(updatedOrder);
    } else {
      res.status(404).json({ message: "Order not found" });
    }
  } catch (error) {
    console.error("Update Status Error:", error);
    res.status(500).json({ message: "Server Error updating order status" });
  }
};
