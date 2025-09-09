import multer from 'multer';
import path from 'path';
import fs from 'fs';
import AppError from './appError.js';

// Ensure upload directories exist
const uploadDir = path.join(process.cwd(), 'uploads');
const photosDir = path.join(uploadDir, 'photos');
const signaturesDir = path.join(uploadDir, 'signatures');

// Create all required directories
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(photosDir)) {
  fs.mkdirSync(photosDir, { recursive: true });
}
if (!fs.existsSync(signaturesDir)) {
  fs.mkdirSync(signaturesDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // Determine the appropriate directory based on the fieldname or route
    let targetDir = uploadDir;
    
    // Check fieldname to determine file type
    if (file.fieldname === 'image' || req.originalUrl.includes('profile-image')) {
      targetDir = photosDir;
      console.log('Storing in photos directory:', photosDir);
    } else if (file.fieldname === 'signature' || req.originalUrl.includes('digital-signature')) {
      targetDir = signaturesDir;
      console.log('Storing in signatures directory:', signaturesDir);
    }
    
    cb(null, targetDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const filename = file.fieldname + '-' + uniqueSuffix + ext;
    
    console.log(`Generated filename: ${filename}`);
    cb(null, filename);
  }
});

// File filter to allow images and documents based on the route/field
const fileFilter = (req, file, cb) => {
  console.log('==== MULTER FILE FILTER DEBUG ====');
  console.log('File received by multer:', {
    fieldname: file.fieldname,
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    route: req.originalUrl
  });
  console.log('Request headers:', JSON.stringify(req.headers));
  
  // For document uploads, allow images and common document types
  if (file.fieldname === 'document' || req.originalUrl.includes('/documents')) {
    console.log('Processing as document upload');
    const allowedMimeTypes = [
      // Images
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/heic', 'image/heif',
      // Documents
      'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    
    console.log(`Checking if mimetype ${file.mimetype} is in allowed list:`, allowedMimeTypes.includes(file.mimetype));
    
    if (allowedMimeTypes.includes(file.mimetype)) {
      console.log(`✅ Accepting file of type: ${file.mimetype}`);
      cb(null, true);
    } else {
      console.log(`❌ Rejecting file of type: ${file.mimetype}`);
      cb(new AppError(`Invalid file type: ${file.mimetype}. Please upload a valid document or image.`, 400), false);
    }
  } 
  // For profile images and signatures, only allow images
  else if (file.mimetype.startsWith('image/')) {
    console.log(`✅ Accepting image file: ${file.mimetype}`);
    cb(null, true);
  } else {
    console.log(`❌ Rejecting non-image file: ${file.mimetype}`);
    cb(new AppError('Not an image! Please upload only images for profile pictures and signatures.', 400), false);
  }
};

// Create multer upload instance with size limits
export const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: fileFilter
});

// Helper to get file URL
export const getFileUrl = (req, filename, fileType = '') => {
  // In production, this would be your actual domain
  const protocol = req.protocol || 'http';
  const host = req.get('host') || '192.168.179.137:5000'; // Fallback to hardcoded IP if host header is missing
  
  // Determine the appropriate subfolder based on the file type or route
  let subfolder = '';
  
  if (fileType === 'photo' || req.originalUrl?.includes('profile-image')) {
    subfolder = 'photos/';
  } else if (fileType === 'signature' || req.originalUrl?.includes('digital-signature')) {
    subfolder = 'signatures/';
  }
  
  // Always include the subfolder in the URL since files are stored in subfolders
  const fileUrl = `${protocol}://${host}/uploads/${subfolder}${filename}`;
  
  console.log(`Generated file URL: ${fileUrl}`);
  return fileUrl;
};
