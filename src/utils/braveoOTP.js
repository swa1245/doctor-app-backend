import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

// Braveo OTP service configuration
const BRAVEO_API_KEY = process.env.BRAVEO_API_KEY;
const BRAVEO_API_URL = process.env.BRAVEO_API_URL || 'https://api.braveo.com/v1';

/**
 * Send OTP via Braveo service
 * @param {string} mobile - Mobile number to send OTP to (10 digits)
 * @param {string} otp - OTP code to send
 * @returns {Promise} - Promise with the response from Braveo API
 */
export const sendOTP = async (mobile, otp) => {
  try {
    // Log environment variables for debugging
    console.log('Environment mode:', process.env.NODE_ENV);
    console.log('Braveo API Key available:', !!BRAVEO_API_KEY);
    console.log('Braveo API URL:', BRAVEO_API_URL);
    
    // In development mode, just log the OTP
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[DEV MODE] OTP for ${mobile}: ${otp}`);
      return { success: true, message: 'OTP logged in development mode' };
    }

    // In production, send OTP via Braveo
    const response = await axios.post(`${BRAVEO_API_URL}/send-otp`, {
      mobile: `+91${mobile}`, // Assuming Indian numbers with +91 prefix
      otp,
      template: 'Your OTP for patient registration is {{otp}}. Valid for 10 minutes.',
    }, {
      headers: {
        'Authorization': `Bearer ${BRAVEO_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    // Check if OTP was sent successfully
    if (response.data && response.data.success) {
      return { success: true, message: 'OTP sent successfully' };
    } else {
      console.error('Failed to send OTP:', response.data);
      return { success: false, message: 'Failed to send OTP. Please try again later.' };
    }
  } catch (error) {
    console.error('Error sending OTP via Fast2SMS:', error);
    throw new Error('Failed to send OTP. Please try again later.');
  }
};

/**
 * Verify OTP via Braveo service (if needed)
 * Note: In most cases, we'll verify OTP against our database, not via Braveo
 * This function is provided in case direct verification via Braveo is needed
 * 
 * @param {string} mobile - Mobile number to verify OTP for
 * @param {string} otp - OTP code to verify
 * @returns {Promise} - Promise with the verification result
 */
export const verifyOTPViaBraveo = async (mobile, otp) => {
  try {
    // In development mode, just return success
    if (process.env.NODE_ENV !== 'production') {
      return { success: true, message: 'OTP verified in development mode' };
    }

    // In production, verify OTP via Braveo
    const response = await axios.post(`${BRAVEO_API_URL}/verify-otp`, {
      mobile: `+91${mobile}`,
      otp
    }, {
      headers: {
        'Authorization': `Bearer ${BRAVEO_API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data;
  } catch (error) {
    console.error('Error verifying OTP via Braveo:', error);
    throw new Error('Failed to verify OTP. Please try again later.');
  }
};
