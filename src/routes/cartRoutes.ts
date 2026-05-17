import express, { Router } from "express";
import {
  addToCart,
  generateCartInvoice,
  removeFromCart,
  decreaseCartItem,
} from "../controllers/cartController";
import { protect } from "../middleware/authMiddleware";

const router: Router = express.Router();

// Apply the 'protect' middleware before the controller runs
router.route("/add").post(protect, addToCart);

// Fetch the full cart data and totals
router.route("/invoice").get(protect, generateCartInvoice);

// NEW: Remove an item from the cart
router.route("/remove/:variantId").delete(protect, removeFromCart);
// Add this under your other routes:
router.route("/decrease/:variantId").put(protect, decreaseCartItem);

export default router;
