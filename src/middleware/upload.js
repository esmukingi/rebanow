// Cloudinary upload middleware
const cloudinary = require('cloudinary').v2;
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  timeout: 120000 // 2 minutes timeout
});

// Configure multer for disk storage
const uploadDir = process.env.UPLOAD_DIR || './uploads';
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Ensure upload directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    console.log('Multer: Saving file to', uploadDir);
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = uniqueSuffix + path.extname(file.originalname);
    console.log('Multer: Generated filename:', filename);
    cb(null, filename);
  }
});

// File filter - only images
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);
  
  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed!'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: fileFilter
});

// Custom upload function that uploads to Cloudinary from disk
const cloudinaryUpload = async (file, retries = 3) => {
  const uploadFile = async (attempt) => {
    try {
      console.log(`[Cloudinary] Starting upload for file: ${file.path} (attempt ${attempt + 1}/${retries})`);
      console.log(`[Cloudinary] File size: ${file.size} bytes`);
      console.log(`[Cloudinary] File mimetype: ${file.mimetype}`);
      
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'rebanow',
        resource_type: 'image',
        timeout: 120000
        // Using Cloudinary API credentials for authenticated uploads
      });
      
      console.log('[Cloudinary] Upload success:', result.secure_url);
      console.log('[Cloudinary] Result public_id:', result.public_id);
      
      // Clean up the local file after upload
      try {
        fs.unlinkSync(file.path);
        console.log('[Cloudinary] Local file cleaned up');
      } catch (cleanupError) {
        console.warn('[Cloudinary] Failed to clean up local file:', cleanupError.message);
      }
      
      return result;
    } catch (error) {
      console.error(`[Cloudinary] Upload error (attempt ${attempt + 1}/${retries}):`, error.message || error.error?.message);
      console.error(`[Cloudinary] Error code:`, error.code);
      console.error(`[Cloudinary] Error http_code:`, error.http_code || error.error?.http_code);
      
      if (attempt < retries - 1 && (error.http_code === 499 || error.error?.http_code === 499)) {
        // Retry on timeout with exponential backoff
        const delay = Math.pow(2, attempt) * 1000; // 1s, 2s, 4s
        console.log(`[Cloudinary] Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        return uploadFile(attempt + 1);
      }
      throw error;
    }
  };
  
  return uploadFile(0);
};

// Export both upload middleware and cloudinaryUpload function
module.exports = { upload, cloudinaryUpload };
