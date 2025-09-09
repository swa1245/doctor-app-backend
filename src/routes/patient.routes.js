import express from 'express';
import * as patientAuthController from '../controllers/patient.auth.controller.js';

const router = express.Router();

// Authentication routes
router.post('/register', patientAuthController.registerPatient);
router.post('/login', patientAuthController.loginPatient);

// Get all patients (for doctor's prescription generation)
router.get('/', patientAuthController.getAllPatients);

// Profile routes (protected)
router.patch(
  '/:patientId',
  patientAuthController.protectPatient,
  patientAuthController.updatePatientProfile
);

// Get patient by ID
router.get('/:patientId', patientAuthController.getPatientById);

export default router;
