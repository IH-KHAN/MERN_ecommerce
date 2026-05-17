import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import connectDB from "./config/db";

// Import all our models
import User from "./models/User";
import Category from "./models/Category";
import Product from "./models/Product";
import Cart from "./models/Cart";
import Order from "./models/Order";

// Load env variables
dotenv.config();

const importData = async (): Promise<void> => {
  try {
    // 1. Connect to DB first (important!)
    await connectDB();

    // 2. Wipe the database clean
    console.log("Clearing old data...");
    await Order.deleteMany();
    await Cart.deleteMany();
    await Product.deleteMany();
    await Category.deleteMany();
    await User.deleteMany();

    // 3. Create Users
    console.log("Generating users...");
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash("password123", salt);

    const createdUsers = await User.insertMany([
      {
        name: "Admin User",
        email: "admin@nutspice.com",
        password: hashedPassword,
        role: "admin",
      },
      {
        name: "Test Customer",
        email: "customer@nutspice.com",
        password: hashedPassword,
        role: "customer",
      },
    ]);

    // 4. Create Categories
    console.log("Generating categories...");
    const createdCategories = await Category.insertMany([
      {
        name: "Spices",
        description: "Premium aromatic spices from around the world.",
      },
      { 
        name: "Nuts", 
        description: "Fresh, roasted, and raw premium nuts." 
      },
    ]);

    const spicesId = createdCategories[0]!._id;
    const nutsId = createdCategories[1]!._id;

    // 5. Create Products
    console.log("Generating products...");
    const sampleProducts = [
      {
        name: "Afghan Saffron",
        description: "Top-tier organic saffron threads with intense aroma and color.",
        categoryId: spicesId,
        isOrganic: true,
        mainImage: "/images/saffron.jpg",
        variants: [
          {
            sku: "SAF-1G",
            price: 15.99,
            stockQty: 50,
            weightFraction: { numerator: 1, denominator: 1 },
            unit: "gram",
            isAvailable: true,
          },
        ],
      },
      {
        name: "Roasted Cashews",
        description: "Lightly salted, perfectly roasted jumbo cashews.",
        categoryId: nutsId,
        isOrganic: false,
        mainImage: "/images/cashews.jpg",
        variants: [
          {
            sku: "CASH-250G",
            price: 8.5,
            stockQty: 100,
            weightFraction: { numerator: 1, denominator: 4 },
            unit: "kg",
            isAvailable: true,
          },
        ],
      },
    ];

    await Product.insertMany(sampleProducts);

    console.log("✅ Data Imported Successfully!");
    process.exit(0);
  } catch (error: any) {
    // Using ': any' here is the quickest way to fix TS18046 
    // and allow access to error.message
    console.error(`❌ Error importing data: ${error.message}`);
    process.exit(1);
  }
};

// Execute the function
importData();