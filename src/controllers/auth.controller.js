import Doctor from '../models/doctor.model.js';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const signToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  });
};

const createSendToken = (user, statusCode, res) => {
  const token = signToken(user._id);
  const cookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES_IN * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };

  // Remove password from output
  user.password = undefined;

  res.status(statusCode).json({
    status: 'success',
    token,
    data: {
      user,
    },
  });
};

export const register = async (req, res, next) => {
  try {
    const { name, email, mobile, password, specialization, experience, consultationFee } = req.body;

    // 1) Check if user exists with email or mobile
    const existingUser = await Doctor.findOne({ $or: [{ email }, { mobile }] });
    if (existingUser) {
      return res.status(400).json({
        status: 'error',
        message: 'User with this email or mobile already exists',
      });
    }

    // 2) Create new doctor
    const newDoctor = await Doctor.create({
      name,
      email,
      mobile,
      password,
      specialization,
      experience,
      consultationFee,
    });

    // 3) Generate OTP and save to database
    const otp = newDoctor.createOTP();
    await newDoctor.save({ validateBeforeSave: false });

    // 4) Send OTP via SMS (in production, you would uncomment this)
    // await twilioClient.messages.create({
    //   body: `Your OTP for doctor registration is ${otp}. Valid for 10 minutes.`,
    //   from: process.env.TWILIO_PHONE_NUMBER,
    //   to: `+91${mobile}`
    // });

    // For development, log the OTP to console
    console.log(`OTP for ${mobile}: ${otp}`);

    // 5) Send response
    res.status(201).json({
      status: 'success',
      message: 'OTP sent to your mobile number',
      userId: newDoctor._id,
    });
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

export const verifyOTP = async (req, res) => {
  try {
    const { userId, otp } = req.body;

    // 1) Find the doctor
    const doctor = await Doctor.findById(userId);
    if (!doctor) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found',
      });
    }

    // 2) Check if OTP matches and is not expired
    if (doctor.otp !== otp || doctor.otpExpires < Date.now()) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or expired OTP',
      });
    }

    // 3) Mark doctor as verified and clear OTP
    doctor.isVerified = true;
    doctor.otp = undefined;
    doctor.otpExpires = undefined;
    await doctor.save({ validateBeforeSave: false });

    // 4) Log the doctor in, send JWT
    createSendToken(doctor, 200, res);
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1) Check if email and password exist
    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide email and password',
      });
    }

    // 2) Check if doctor exists && password is correct
    const doctor = await Doctor.findOne({ email }).select('+password');

    if (!doctor || !(await doctor.correctPassword(password, doctor.password))) {
      return res.status(401).json({
        status: 'error',
        message: 'Incorrect email or password',
      });
    }

    // 3) If everything ok, send token to client
    createSendToken(doctor, 200, res);
  } catch (error) {
    res.status(400).json({
      status: 'error',
      message: error.message,
    });
  }
};

export const protect = async (req, res, next) => {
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

    // 3) Check if doctor still exists
    const currentDoctor = await Doctor.findById(decoded.id);
    if (!currentDoctor) {
      return res.status(401).json({
        status: 'fail',
        message: 'The user belonging to this token does no longer exist.',
      });
    }

    // Grant access to protected route
    req.user = currentDoctor;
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

// Logout functionality
export const logout = async (req, res) => {
  try {
    // Clear the JWT cookie by setting it to expire immediately
    const cookieOptions = {
      expires: new Date(Date.now() - 10 * 1000), // Expire 10 seconds ago
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    };

    res.cookie('jwt', 'loggedout', cookieOptions);

    res.status(200).json({
      status: 'success',
      message: 'Successfully logged out',
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong during logout',
    });
  }
};
