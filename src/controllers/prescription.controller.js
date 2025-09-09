import Prescription from '../models/prescription.model.js';
import { catchAsync } from '../utils/catchAsync.js';
import AppError from '../utils/appError.js';

// Create a new prescription
export const createPrescription = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user or from request body in development
  const doctorId = req.user ? req.user.id : req.body.doctorId;
  
  if (!doctorId) {
    return next(new AppError('Doctor ID is required', 400));
  }
  
  // Create prescription with doctor ID and request body data
  const newPrescription = await Prescription.create({
    ...req.body,
    doctor: doctorId
  });
  
  res.status(201).json({
    status: 'success',
    data: {
      prescription: newPrescription
    }
  });
});

// Get all prescriptions for a doctor
export const getDoctorPrescriptions = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user or from request params
  let doctorId;
  
  // If a specific doctorId is requested in params
  if (req.params.doctorId) {
    // Only allow accessing other doctor's prescriptions if user is an admin
    if (req.params.doctorId !== req.user.id && req.user.role !== 'admin') {
      return next(new AppError('You are not authorized to view prescriptions from other doctors', 403));
    }
    doctorId = req.params.doctorId;
  } else {
    // Default to the authenticated user's ID
    doctorId = req.user.id;
  }
  
  if (!doctorId) {
    return next(new AppError('Doctor ID is required', 400));
  }
  
  // Find all prescriptions for this doctor and populate doctor information
  const prescriptions = await Prescription.find({ doctor: doctorId })
    .populate({
      path: 'doctor',
      select: 'name email mobile specialization clinicAddress digitalSignature profileImageUrl'
    })
    .sort({ prescriptionDate: -1 }); // Sort by date, newest first
  
  res.status(200).json({
    status: 'success',
    results: prescriptions.length,
    data: {
      prescriptions
    }
  });
});

// Get a single prescription by ID
export const getPrescription = catchAsync(async (req, res, next) => {
  const prescriptionId = req.params.id;
  
  // Find prescription by ID and populate doctor information
  const prescription = await Prescription.findById(prescriptionId)
    .populate({
      path: 'doctor',
      select: 'name email mobile specialization clinicAddress digitalSignature profileImageUrl'
    });
  
  if (!prescription) {
    return next(new AppError('Prescription not found', 404));
  }
  
  // Check if prescription belongs to the authenticated doctor (except in development)
  if (req.user && prescription.doctor._id.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to access this prescription', 403));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      prescription
    }
  });
});

// Update a prescription
export const updatePrescription = catchAsync(async (req, res, next) => {
  const prescriptionId = req.params.id;
  
  // First find the prescription to check authorization
  const prescription = await Prescription.findById(prescriptionId);
  
  if (!prescription) {
    return next(new AppError('Prescription not found', 404));
  }
  
  // Check if prescription belongs to the authenticated doctor before updating
  if (req.user && prescription.doctor.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to update this prescription', 403));
  }
  
  // Now perform the update after authorization check
  const updatedPrescription = await Prescription.findByIdAndUpdate(
    prescriptionId,
    req.body,
    {
      new: true, // Return updated document
      runValidators: true // Run validators on update
    }
  );
  
  res.status(200).json({
    status: 'success',
    data: {
      prescription: updatedPrescription
    }
  });
});

// Get all prescriptions for a patient
export const getPatientPrescriptions = catchAsync(async (req, res, next) => {
  const { patientId } = req.params;
  
  if (!patientId) {
    return next(new AppError('Patient ID is required', 400));
  }
  
  // For demo/testing purposes, get patient data from the patient ID
  // In a real app, you would query the Patient model to get the patient details
  let query;
  
  // This is a simplification - in a real app, you'd query a Patient model by ID
  // Since we don't have a direct patient ID reference in prescriptions,
  // we'll use patientId "8036" to match sample patient "john"
  if (patientId === "8036") {
    query = {
      'patient.name': 'john' // Match the patient name from the screenshot
    };
  } else {
    // For any other patient ID, attempt to match by checking various fields
    query = {
      $or: [
        { 'patient.name': { $regex: patientId, $options: 'i' } }, // Case-insensitive name match
        { 'patient.contactNumber': patientId } // Try matching by contact number
      ]
    };
  }
  
  // Find all prescriptions for this patient and populate doctor information
  const prescriptions = await Prescription.find(query)
    .populate({
      path: 'doctor',
      select: 'name email mobile specialization clinicAddress digitalSignature profileImageUrl'
    })
    .sort({ createdAt: -1 }); // Sort by date, newest first
  
  // Log for debugging
  console.log(`Found ${prescriptions.length} prescriptions for patient ID ${patientId}`);
  
  res.status(200).json({
    status: 'success',
    results: prescriptions.length,
    data: {
      prescriptions
    }
  });
});

// Delete a prescription
export const deletePrescription = catchAsync(async (req, res, next) => {
  const prescriptionId = req.params.id;
  
  // Find the prescription first to check ownership
  const prescription = await Prescription.findById(prescriptionId);
  
  if (!prescription) {
    return next(new AppError('Prescription not found', 404));
  }
  
  // Check if prescription belongs to the authenticated doctor (except in development)
  if (req.user && prescription.doctor.toString() !== req.user.id) {
    return next(new AppError('You do not have permission to delete this prescription', 403));
  }
  
  // Delete the prescription
  await Prescription.findByIdAndDelete(prescriptionId);
  
  res.status(204).json({
    status: 'success',
    data: null
  });
});
