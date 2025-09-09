import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import validator from 'validator';

// Define document schema for doctor documents
const documentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  originalName: {
    type: String,
    required: true
  },
  fileUrl: {
    type: String,
    required: true
  },
  s3Key: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  uploadDate: {
    type: Date,
    default: Date.now
  },
  documentType: {
    type: String,
    enum: ['degree', 'license', 'certificate', 'identification', 'other'],
    default: 'other'
  },
  description: {
    type: String,
    default: ''
  }
}, { _id: true });

const doctorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter your name'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Please enter your email'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email'],
  },
  mobile: {
    type: String,
    required: [true, 'Please enter your mobile number'],
    unique: true,
    validate: {
      validator: function (v) {
        return /^[0-9]{10}$/.test(v);
      },
      message: props => `${props.value} is not a valid mobile number!`
    }
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: 8,
    select: false,
  },
  specialization: {
    type: String,
    required: false,
    default: 'General Physician'
  },
  experience: {
    type: Number,
    required: false,
    default: 0
  },
  consultationFee: {
    type: Number,
    required: false,
    default: 500
  },
  // Additional fields for doctor profile
  firstName: {
    type: String,
    required: false
  },
  lastName: {
    type: String,
    required: false
  },
  age: {
    type: Number,
    required: false
  },
  gender: {
    type: String,
    required: false,
    enum: ['Male', 'Female', 'Other', '']
  },
  shortBio: {
    type: String,
    required: false
  },
  qualifications: {
    type: [String],
    required: false,
    default: []
  },
  clinicName: {
    type: String,
    required: false
  },
  clinicAddress: {
    type: String,
    required: false
  },
  contactPhone: {
    type: String,
    required: false
  },
  profileSetupComplete: {
    type: Boolean,
    default: false
  },
  govtIdUploaded: {
    type: Boolean,
    default: false
  },
  medicalLicenseUploaded: {
    type: Boolean,
    default: false
  },
  medicalLicenseUrl: {
    type: String,
    default: ''
  },
  medicalLicenseFileId: {
    type: String,
    default: ''
  },
  signatureUploaded: {
    type: Boolean,
    default: false
  },
  digitalSignature: {
    type: String,
    default: ''
  },
  signatureFileId: {
    type: String,
    default: ''
  },
  profileImage: {
    type: Boolean,
    default: false
  },
  profileImageUrl: {
    type: String,
    default: ''
  },
  profileImageFileId: {
    type: String,
    default: ''
  },
  documents: [{
    name: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    fileUrl: {
      type: String,
      required: true
    },
    s3Key: {
      type: String,
      required: true
    },
    fileType: {
      type: String,
      required: true
    },
    fileSize: {
      type: Number,
      required: true
    },
    uploadDate: {
      type: Date,
      default: Date.now
    },
    documentType: {
      type: String,
      enum: ['degree', 'license', 'certificate', 'identification', 'government-id', 'medical-license', 'other'],
      default: 'other'
    },
    description: {
      type: String,
      default: ''
    }
  }],
  availableSlots: [{
    day: {
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
      required: true
    },
    startTime: {
      type: String,
      required: true
    },
    endTime: {
      type: String,
      required: true
    }
  }],
  isVerified: {
    type: Boolean,
    default: false,
  },
  otp: String,
  otpExpires: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
}, {
  timestamps: true,
});

// Hash password before saving
doctorSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Method to check password
doctorSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

// Method to generate OTP
doctorSchema.methods.createOTP = function () {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.otp = otp;
  this.otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  return otp;
};

const Doctor = mongoose.model('Doctor', doctorSchema);

export default Doctor;
