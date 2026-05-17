import express, { Router } from "express";
import {
  createOrder,
  getOrderById,
  getOrders,
  updateOrderStatus,
} from "../controllers/orderController";
import { protect, admin } from "../middleware/authMiddleware";

const router: Router = express.Router();

// Public/Customer Routes
router.route("/checkout").post(protect, createOrder);

// Admin Routes (Put these BEFORE the /:id route so Express doesn't confuse 'status' with an ID)
router.route("/").get(protect, admin, getOrders);
router.route("/:id/status").put(protect, admin, updateOrderStatus);

// Shared Route (Customers fetching their own receipt, or Admins viewing it)
router.route("/:id").get(protect, getOrderById);

export default router;
