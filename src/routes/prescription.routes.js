import express from 'express';
import * as prescriptionController from '../controllers/prescription.controller.js';
import * as authController from '../controllers/auth.controller.js';

const router = express.Router();

// Public routes
router.get('/patient/:patientId', prescriptionController.getPatientPrescriptions);

// Protected routes (require authentication)
router.use(authController.protect);

// Specific protected routes FIRST to avoid :id catching them
router.get('/my-prescriptions', prescriptionController.getDoctorPrescriptions);
router.get('/doctor/:doctorId', prescriptionController.getDoctorPrescriptions);

// Create/update/delete
router.post('/', prescriptionController.createPrescription);
router.patch('/:id', prescriptionController.updatePrescription);
router.delete('/:id', prescriptionController.deletePrescription);

// Keep param route LAST so it doesn't intercept named routes
router.get('/:id', prescriptionController.getPrescription);

export default router;
