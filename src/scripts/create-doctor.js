// Script to create a test doctor account
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Define Doctor schema
const doctorSchema = new mongoose.Schema({
  name: String,
  email: String,
  mobile: String,
  password: String,
  specialization: String,
  experience: Number,
  consultationFee: Number,
  isVerified: Boolean
});

// Create Doctor model
const Doctor = mongoose.model('Doctor', doctorSchema);

// Connect to MongoDB
const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/healthcare_db';
    await mongoose.connect(mongoURI);
    console.log('MongoDB Connected...');
    return true;
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

// Create test doctor
const createTestDoctor = async () => {
  try {
    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('doctor123', salt);
    
    // Create doctor
    const doctor = await Doctor.create({
      name: 'Dr. John Smith',
      email: 'doctor@example.com',
      mobile: '9876543210',
      password: hashedPassword,
      specialization: 'Cardiologist',
      experience: 10,
      consultationFee: 1000,
      isVerified: true
    });
    
    console.log('Doctor created successfully:');
    console.log('Email: doctor@example.com');
    console.log('Password: doctor123');
    console.log('Doctor ID:', doctor._id);
  } catch (error) {
    console.error('Error creating doctor:', error);
  }
};

// Run the script
const main = async () => {
  const connected = await connectDB();
  if (connected) {
    await createTestDoctor();
    await mongoose.disconnect();
    console.log('MongoDB Disconnected');
  }
};

main();
