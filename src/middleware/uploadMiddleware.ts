import multer from 'multer';
import path from 'path';
import { Request } from 'express';

// 1. Configure Storage
const storage = multer.diskStorage({
    destination(req: Request, file: Express.Multer.File, cb) {
        // Files will be saved in a folder named 'uploads' at the root of your backend
        cb(null, 'uploads/'); 
    },
    filename(req: Request, file: Express.Multer.File, cb) {
        // Rename the file to prevent overwriting (e.g., image-1678901234.jpg)
        cb(null, `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`);
    }
});

// 2. Configure File Filter
function checkFileType(file: Express.Multer.File, cb: multer.FileFilterCallback) {
    // Allowed extensions
    const filetypes = /jpg|jpeg|png|webp/;
    
    // Check extension
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    // Check mime type
    const mimetype = filetypes.test(file.mimetype);

    if (extname && mimetype) {
        return cb(null, true);
    } else {
        cb(new Error('Error: Images Only (JPG, JPEG, PNG, WEBP)!'));
    }
}

// 3. Initialize Multer
const upload = multer({
    storage,
    fileFilter: function (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
        checkFileType(file, cb);
    }
});

export default upload;