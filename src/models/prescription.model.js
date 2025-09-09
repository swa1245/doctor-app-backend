import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema({
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Doctor',
    required: [true, 'Prescription must belong to a doctor']
  },
  patient: {
    name: {
      type: String,
      required: [true, 'Patient name is required']
    },
    age: {
      type: Number,
      required: [true, 'Patient age is required']
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      required: [true, 'Patient gender is required']
    },
    contactNumber: {
      type: String,
      required: [true, 'Patient contact number is required']
    }
  },
  clinicName: {
    type: String,
    required: [true, 'Clinic name is required']
  },
  prescriptionDate: {
    type: Date,
    default: Date.now
  },
  diagnosis: {
    type: String,
    required: [true, 'Diagnosis is required']
  },
  medications: [{
    name: {
      type: String,
      required: [true, 'Medication name is required']
    },
    dosage: {
      type: String,
      required: [true, 'Dosage is required']
    },
    frequency: {
      type: String,
      required: [true, 'Frequency is required']
    },
    duration: {
      type: String,
      required: [true, 'Duration is required']
    },
    instructions: {
      type: String
    }
  }],
  advice: {
    type: String
  },
  followUpDate: {
    type: Date
  }
}, {
  timestamps: true
});

const Prescription = mongoose.model('Prescription', prescriptionSchema);

export default Prescription;
