import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import validator from 'validator';

const patientSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide your name']
  },
  email: {
    type: String,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  mobile: {
    type: String,
    required: [true, 'Please provide your mobile number'],
    unique: true,
    validate: {
      validator: function(v) {
        return /^[0-9]{10}$/.test(v);
      },
      message: props => `${props.value} is not a valid 10-digit mobile number!`
    }
  },
  password: {
    type: String,
    minlength: 6,
    select: false // Don't include password in query results by default
  },
  age: {
    type: Number
  },
  gender: {
    type: String,
    enum: ['Male', 'Female', 'Other']
  },
  bloodGroup: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  address: {
    type: String
  },
  patientId: {
    type: String,
    unique: true,
    sparse: true, // Allows null values but ensures uniqueness for non-null values
    validate: {
      validator: function(v) {
        return /^[0-9]{4}$/.test(v);
      },
      message: props => `${props.value} is not a valid 4-digit patient ID!`
    }
  },
  isVerified: {
    type: Boolean,
    default: true // Always verified since we're not using OTP verification
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// No OTP methods needed

// Hash the password before saving
patientSchema.pre('save', async function(next) {
  // Only run this function if password was modified
  if (!this.isModified('password')) return next();
  
  // Hash the password with cost of 12
  this.password = await bcrypt.hash(this.password, 12);
  
  next();
});

// Method to check if entered password is correct
patientSchema.methods.correctPassword = async function(candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

const Patient = mongoose.model('Patient', patientSchema);

export default Patient;
