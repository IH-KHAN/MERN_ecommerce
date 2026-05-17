import express, { Router } from "express";
import {
  getCategories,
  createCategory,
  deleteCategory,
  updateCategory,
} from "../controllers/categoryController";
import { protect, admin } from "../middleware/authMiddleware";

const router: Router = express.Router();

router
  .route("/")
  .get(getCategories) // Public: Anyone can view the list of categories
  .post(protect, admin, createCategory); // Protected: Only admins can create one
// Add this right below your router.post route
router
  .route("/:id")
  .put(protect, admin, updateCategory)
  .delete(protect, admin, deleteCategory);

export default router;
