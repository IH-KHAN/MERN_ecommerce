import express, { Router } from "express";
import {
  authUser,
  registerUser,
  getUsers,
  updateUserRole,
} from "../controllers/userController";
import { protect, admin } from "../middleware/authMiddleware";

const router: Router = express.Router();

// Here is the fix: We map both POST (Register) and GET (Fetch All) to the base "/" route
router.route("/").post(registerUser).get(protect, admin, getUsers);

router.post("/login", authUser);

// The role update route
router.route("/:id/role").put(protect, admin, updateUserRole);

export default router;
