import { Request, Response } from "express";
import Product from "../models/Product";
import fs from "fs";
import path from "path";

/**
 * @desc    Fetch all products (with optional category filtering)
 * @route   GET /api/products
 * @access  Public
 */
export const getProducts = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    // 1. FIX: Add "as string" to explicitly tell TypeScript the type
    const category = req.query.category as string;

    // 2. Build our database filter
    const filter =
      category && category !== "All" ? { categoryId: category } : {};

    // 3. Pass the filter into our Mongoose find() query
    const products = await Product.find(filter);

    res.status(200).json(products);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error fetching products: ${error.message}`);
    }
    res.status(500).json({ message: "Server Error: Could not fetch products" });
  }
};

/**
 * @desc    Fetch single product by ID
 * @route   GET /api/products/:id
 * @access  Public
 */
export const getProductById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      res.status(200).json(product);
    } else {
      // If the query succeeds but no product matches the ID
      res.status(404).json({ message: "Product not found in our inventory" });
    }
  } catch (error) {
    // This catches malformed ObjectIds (e.g., if someone types an invalid ID in the URL)
    if (error instanceof Error) {
      console.error(`Error fetching product: ${error.message}`);
    }
    res.status(500).json({ message: "Server Error: Invalid Product ID" });
  }
};

/**
 * @desc    Create a new product (Master + Variants)
 * @route   POST /api/products
 * @access  Private/Admin
 */
export const createProduct = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { name, description, categoryId, isOrganic, mainImage, variants } =
      req.body;

    const product = new Product({
      name,
      description,
      categoryId,
      isOrganic,
      mainImage,
      variants, // Expecting an array of variant objects matching the IVariant interface
    });

    const createdProduct = await product.save();

    // Emit real-time event to all connected clients
    const io = req.app.get("socketio");
    if (io) {
      io.emit("newProduct", createdProduct);
    }

    res.status(201).json(createdProduct);
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error creating product: ${error.message}`);
    }
    res
      .status(500)
      .json({ message: "Server Error: Could not create product." });
  }
};

/**
 * @desc    Update an existing product
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
export const updateProduct = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { name, description, categoryId, isOrganic, mainImage, variants } =
      req.body;

    const product = await Product.findById(req.params.id);

    if (product) {
      // --- NEW: Orphaned Image Cleanup ---
      // If the admin uploaded a new image, delete the old one from the server to save space
      if (mainImage && product.mainImage && mainImage !== product.mainImage) {
        const rootDir = path.resolve();
        const oldImagePath = path.join(rootDir, product.mainImage);

        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      // ------------------------------------

      product.name = name || product.name;
      product.description = description || product.description;
      product.categoryId = categoryId || product.categoryId;
      product.isOrganic =
        isOrganic !== undefined ? isOrganic : product.isOrganic;
      product.mainImage = mainImage || product.mainImage;

      // Overwrite the variants array entirely if a new one is provided
      if (variants) {
        product.variants = variants;
      }

      const updatedProduct = await product.save();

      // Emit real-time event to all connected clients
      const io = req.app.get("socketio");
      if (io) {
        io.emit("updateProduct", updatedProduct);
      }

      res.json(updatedProduct);
    } else {
      res.status(404).json({ message: "Product not found." });
    }
  } catch (error) {
    if (error instanceof Error) {
      console.error(`Error updating product: ${error.message}`);
    }
    res
      .status(500)
      .json({ message: "Server Error: Could not update product." });
  }
};

/**
 * @desc    Delete a product and its image
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
export const deleteProduct = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404).json({ message: "Product not found" });
      return;
    }

    // 1. Delete the image file from the server
    if (product.mainImage) {
      const rootDir = path.resolve();
      const imagePath = path.join(rootDir, product.mainImage);

      // Check if file exists before trying to delete to prevent crashes
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    // 2. Delete the product from the database
    await Product.deleteOne({ _id: product._id });

    // Emit real-time event to all connected clients
    const io = req.app.get("socketio");
    if (io) {
      io.emit("deleteProduct", product._id);
    }

    res.status(200).json({ message: "Product removed" });
  } catch (error) {
    console.error("Delete Product Error:", error);
    res.status(500).json({ message: "Server error deleting product" });
  }
};
