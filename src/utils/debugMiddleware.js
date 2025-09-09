// Debug middleware to log authentication and request details
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

// Middleware to debug authentication headers and token
export const debugAuthMiddleware = (req, res, next) => {
  console.log('==== AUTH DEBUG MIDDLEWARE ====');
  console.log('Request URL:', req.originalUrl);
  console.log('Request Method:', req.method);
  
  // Log all headers
  console.log('Request Headers:');
  Object.entries(req.headers).forEach(([key, value]) => {
    console.log(`  ${key}: ${key === 'authorization' ? value.substring(0, 15) + '...' : value}`);
  });
  
  // Check for authorization header
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    console.log('❌ No Authorization header found');
  } else if (!authHeader.startsWith('Bearer ')) {
    console.log('❌ Authorization header does not start with "Bearer "');
  } else {
    const token = authHeader.split(' ')[1];
    console.log('✅ Bearer token found:', token.substring(0, 10) + '...');
    
    // Try to decode the token
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('✅ Token successfully verified');
      console.log('Token payload:', {
        id: decoded.id,
        iat: decoded.iat,
        exp: decoded.exp,
        expiresIn: new Date(decoded.exp * 1000).toISOString()
      });
    } catch (error) {
      console.log('❌ Token verification failed:', error.message);
    }
  }
  
  // For multipart/form-data requests
  if (req.headers['content-type'] && req.headers['content-type'].includes('multipart/form-data')) {
    console.log('✅ Multipart form data detected');
  }
  
  next();
};
