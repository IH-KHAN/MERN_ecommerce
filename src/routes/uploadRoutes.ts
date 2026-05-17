import path from "path";
import express from "express";
import multer from "multer";
import fs from "fs";

const router = express.Router();

// 1. Automatically create the 'uploads' folder if it doesn't exist
const uploadDir = path.join(path.resolve(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// 2. Configure Multer Storage
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, "uploads/"); // Save files to the uploads directory
  },
  filename(req, file, cb) {
    // Create a unique filename: image-1699999999.jpg
    cb(
      null,
      `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`,
    );
  },
});

// 3. Filter for Image Files Only
function checkFileType(
  file: Express.Multer.File,
  cb: multer.FileFilterCallback,
) {
  const filetypes = /jpg|jpeg|png|webp/;
  const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error("Images only! (JPG, JPEG, PNG, WEBP)"));
  }
}

const upload = multer({
  storage,
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  },
});

// 4. The Upload Endpoint
// POST /api/upload
router.post("/", upload.single("image"), (req, res) => {
  if (!req.file) {
    res.status(400).send({ message: "No image file provided" });
    return;
  }

  // Return the formatted path for the frontend to save in MongoDB
  // Using POSIX separator so Windows paths (\) don't break the web URL (/)
  const formattedPath = `/${req.file.path.split(path.sep).join("/")}`;
  res.send(formattedPath);
});

export default router;
