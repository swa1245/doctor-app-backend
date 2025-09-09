import express from 'express';
import * as authController from '../controllers/auth.controller.js';
import * as doctorController from '../controllers/doctor.controller.js';
import { upload } from '../utils/fileUpload.js';

const router = express.Router();

// Authentication routes
router.post('/register', authController.register);
router.post('/verify-otp', authController.verifyOTP);
router.post('/login', authController.login);
router.post('/logout', authController.logout);

// Public routes - no authentication required for development
// No public routes for doctor profile - all require authentication

// Protected routes (require authentication)
router.use(authController.protect);

// Protected doctor profile routes
// Accept optional image/signature files on the same profile endpoint
router.post(
  '/profile',
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'signature', maxCount: 1 },
    { name: 'document', maxCount: 1 },
    { name: 'medicalLicense', maxCount: 1 }
  ]),
  doctorController.updateProfile
); // Moved to protected routes
router.get('/profile', doctorController.getMyProfile);
router.patch('/update-availability', doctorController.updateAvailability);

// Digital signature and profile image routes (protected)
router.post('/digital-signature', doctorController.updateDigitalSignature);
router.post('/profile-image', doctorController.updateProfileImage);

// File upload routes (protected)
router.post('/profile-image-upload', upload.single('image'), doctorController.updateProfileImageFile);
router.post('/digital-signature-upload', upload.single('signature'), doctorController.updateDigitalSignatureFile);
router.post('/digital-signature-base64', doctorController.updateDigitalSignatureBase64);

// Document upload routes (protected) - accept 'document' or 'file'
router.post(
  '/documents',
  upload.fields([
    { name: 'document', maxCount: 1 },
    { name: 'file', maxCount: 1 }
  ]),
  doctorController.uploadDocumentToS3
);

// Dedicated medical license upload route
router.post('/medical-license-upload', upload.single('medicalLicense'), doctorController.uploadMedicalLicenseFile);
router.get('/documents', doctorController.getDocuments);
router.delete('/documents/:documentId', doctorController.deleteDocument);

// Appointments - to be implemented later
// router.get('/appointments', appointmentController.getMyAppointments);
// router.get('/appointments/:id', appointmentController.getAppointment);
// router.patch('/appointments/:id/status', appointmentController.updateAppointmentStatus);

export default router;
