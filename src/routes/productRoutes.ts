import express, { Router } from "express";
import { 
    getProducts, 
    getProductById, 
    createProduct, 
    updateProduct, 
    deleteProduct 
} from '../controllers/productController';
import { protect, admin } from '../middleware/authMiddleware'; // Import the security guards

const router: Router = express.Router();

// Route: /api/products
// GET is public (anyone can view the shop)
// POST is private and restricted to admins
router.route('/')
    .get(getProducts)
    .post(protect, admin, createProduct);

// Route: /api/products/:id
// GET is public
// PUT and DELETE are private and restricted to admins
router.route('/:id')
    .get(getProductById)
    .put(protect, admin, updateProduct)
    .delete(protect, admin, deleteProduct);

export default router;
