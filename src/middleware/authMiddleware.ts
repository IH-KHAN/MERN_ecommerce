import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import User, { IUser } from "../models/User";

// Extend Express Request to include our User model
declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

interface JwtPayload {
  id: string;
}

/**
 * Middleware to protect routes (Requires valid JWT)
 */
export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  let token: string | undefined;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Get token from header
      token = req.headers.authorization.split(" ")[1];

      // Ensure token actually exists after splitting
      if (!token) {
        res.status(401).json({ message: "Not authorized, token missing" });
        return;
      }

      // Ensure secret exists
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        throw new Error("JWT_SECRET is not defined in environment variables");
      }

      // THE FIX: Cast to unknown first, then to our custom JwtPayload
      const decoded = jwt.verify(token, secret) as unknown as JwtPayload;

      // Fetch the user from DB and attach to req.user
      const user = await User.findById(decoded.id).select("-password");

      if (!user) {
        res
          .status(401)
          .json({ message: "Not authorized, user no longer exists" });
        return;
      }

      req.user = user;
      next();
    } catch (error) {
      res
        .status(401)
        .json({ message: "Not authorized, token failed or expired" });
    }
  } else {
    res.status(401).json({ message: "Not authorized, no token provided" });
  }
};

/**
 * Middleware to restrict routes to Admins only
 * Must be used AFTER the `protect` middleware
 */
export const admin = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({ message: "Not authorized as an admin" });
  }
};
