import Patient from '../models/patient.model.js';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

// Generate JWT token for patient
const signToken = (id) => {
  return jwt.sign({ id, role: 'patient' }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

// Create and send token with response
const createSendToken = (patient, statusCode, res) => {
  const token = signToken(patient._id);
  
  // Remove sensitive information
  patient.otp = undefined;
  patient.otpExpires = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      patient,
    },
  });
};

/**
 * Register a new patient with username/password
 */
export const registerPatient = async (req, res) => {
  try {
    const { mobile, name, email, password, gender, age, bloodGroup, patientId } = req.body;

    // Check if required fields are provided
    if (!mobile || !name || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide mobile number, name, and password',
      });
    }

    // Check if patient already exists with this mobile number
    const existingPatient = await Patient.findOne({ mobile });
    if (existingPatient) {
      return res.status(400).json({
        status: 'error',
        message: 'Mobile number already registered. Please login instead.',
      });
    }

    // Check if email is provided and already exists
    if (email) {
      const emailExists = await Patient.findOne({ email });
      if (emailExists) {
        return res.status(400).json({
          status: 'error',
          message: 'Email already registered. Please use a different email.',
        });
      }
    }

    // Check if patientId is provided and already exists
    let finalPatientId = patientId;
    if (finalPatientId) {
      const idExists = await Patient.findOne({ patientId: finalPatientId });
      if (idExists) {
        // Generate a new ID if collision occurs
        let newId;
        let idUnique = false;
        
        // Try up to 10 times to find a unique ID
        for (let i = 0; i < 10; i++) {
          newId = Math.floor(1000 + Math.random() * 9000).toString();
          const checkId = await Patient.findOne({ patientId: newId });
          if (!checkId) {
            idUnique = true;
            finalPatientId = newId;
            break;
          }
        }
        
        if (!idUnique) {
          return res.status(400).json({
            status: 'error',
            message: 'Could not generate a unique patient ID. Please try again.',
          });
        }
      }
    }

    // Create new patient with provided information
    const newPatient = await Patient.create({
      mobile,
      name,
      email,
      password,
      gender,
      age,
      bloodGroup,
      patientId: finalPatientId, // Add the patient ID
      isVerified: true, // No OTP verification needed
    });

    // Send token for immediate login
    createSendToken(newPatient, 201, res);
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

// OTP verification removed

/**
 * Login patient with email and password
 */
export const loginPatient = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check if required fields are provided
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password',
      });
    }

    // Build query based on email
    const query = { email };

    // Find patient with query and explicitly select password field
    const patient = await Patient.findOne(query).select('+password');
    
    // Check if patient exists and password is correct
    if (!patient || !(await patient.correctPassword(password, patient.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication failed. Please check your credentials.',
      });
    }

    // Send token
    createSendToken(patient, 200, res);
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

// OTP resend functionality removed

/**
 * Update patient profile after registration
 */
export const updatePatientProfile = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { name, email, age, gender, address } = req.body;

    // Find the patient
    const patient = await Patient.findById(patientId);
    if (!patient) {
      return res.status(404).json({
        status: 'error',
        message: 'Patient not found',
      });
    }

    // Update patient information
    if (name) patient.name = name;
    if (email) patient.email = email;
    if (age) patient.age = age;
    if (gender) patient.gender = gender;
    if (address) patient.address = address;

    // Save updated patient
    await patient.save();

    // Send response
    res.status(200).json({
      status: 'success',
      data: {
        patient,
      },
    });
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

/**
 * Protect routes - middleware to check if patient is authenticated
 */
/**
 * Get all patients - for doctor's prescription generation
 */
export const getAllPatients = async (req, res) => {
  try {
    // Find all patients
    const patients = await Patient.find();
    
    // Send response with all patients
    res.status(200).json({
      status: 'success',
      results: patients.length,
      patients: patients.map(patient => ({
        _id: patient._id,
        name: patient.name,
        email: patient.email,
        mobile: patient.mobile,
        gender: patient.gender,
        age: patient.age,
        bloodGroup: patient.bloodGroup,
        createdAt: patient.createdAt,
        patientId: patient.patientId // Add patientId to the response
      }))
    });
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

/**
 * Get patient by ID
 */
export const getPatientById = async (req, res) => {
  try {
    const { patientId } = req.params;
    let patient;
    
    // First try to find by patientId (4-digit ID)
    patient = await Patient.findOne({ patientId: patientId });
    
    // If not found, try to find by MongoDB _id
    if (!patient && patientId.match(/^[0-9a-fA-F]{24}$/)) {
      patient = await Patient.findById(patientId);
    }
    
    if (!patient) {
      return res.status(404).json({
        status: 'error',
        message: 'Patient not found',
      });
    }
    
    // Send response with patient data including email and mobile
    res.status(200).json({
      status: 'success',
      data: {
        patient: {
          _id: patient._id,
          name: patient.name,
          email: patient.email,
          mobile: patient.mobile,
          gender: patient.gender,
          age: patient.age,
          bloodGroup: patient.bloodGroup,
          patientId: patient.patientId,
          createdAt: patient.createdAt
        }
      },
    });
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

export const protectPatient = async (req, res, next) => {
  try {
    // 1) Getting token and check if it's there
    let token;
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith('Bearer')
    ) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        status: 'fail',
        message: 'You are not logged in! Please log in to get access.',
      });
    }

    // 2) Verification token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 3) Check if patient still exists
    const currentPatient = await Patient.findById(decoded.id);
    if (!currentPatient) {
      return res.status(401).json({
        status: 'fail',
        message: 'The user belonging to this token does no longer exist.',
      });
    }

    // 4) Check if the token is for a patient
    if (decoded.role !== 'patient') {
      return res.status(403).json({
        status: 'fail',
        message: 'This route is only accessible to patients.',
      });
    }

    // Grant access to protected route
    req.patient = currentPatient;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        status: 'fail',
        message: 'Invalid token. Please log in again!',
      });
    } else if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        status: 'fail',
        message: 'Your token has expired! Please log in again.',
      });
    }
    
    return res.status(500).json({
      status: 'error',
      message: 'Something went wrong during authentication',
    });
  }
};
