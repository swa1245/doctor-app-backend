import AWS from 'aws-sdk';
import fs from 'fs';
import path from 'path';
import AppError from './appError.js';

// Configure AWS SDK
const configureS3 = () => {
  // Check if all required environment variables are set
  if (!process.env.AWS_ACCESS_KEY_ID || 
      !process.env.AWS_SECRET_ACCESS_KEY || 
      !process.env.AWS_REGION || 
      !process.env.AWS_S3_BUCKET) {
    throw new Error('AWS S3 environment variables are not properly configured');
  }

  // Configure AWS SDK with credentials
  AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
  });

  // Create S3 service object
  return new AWS.S3();
};

// Upload file to S3 from local path
export const uploadFileToS3 = async (filePath, key, contentType = null) => {
  try {
    const s3 = configureS3();
    const fileContent = fs.readFileSync(filePath);
    
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key,
      Body: fileContent,
      ACL: 'public-read', // Make file publicly accessible
      ContentType: contentType || 'application/octet-stream'
    };
    
    // Upload file to S3
    const result = await s3.upload(params).promise();
    return result.Location; // Return the URL of the uploaded file
  } catch (error) {
    console.error('Error uploading file to S3:', error);
    throw new AppError(`Failed to upload file to S3: ${error.message}`, 500);
  }
};

// Upload buffer directly to S3
export const uploadBufferToS3 = async (buffer, key, contentType = null) => {
  try {
    const s3 = configureS3();
    
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key,
      Body: buffer,
      ACL: 'public-read', // Make file publicly accessible
      ContentType: contentType || 'application/octet-stream'
    };
    
    // Upload buffer to S3
    const result = await s3.upload(params).promise();
    return result.Location; // Return the URL of the uploaded file
  } catch (error) {
    console.error('Error uploading buffer to S3:', error);
    throw new AppError(`Failed to upload buffer to S3: ${error.message}`, 500);
  }
};

// Delete file from S3
export const deleteFileFromS3 = async (key) => {
  try {
    const s3 = configureS3();
    
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key
    };
    
    // Delete file from S3
    await s3.deleteObject(params).promise();
    return true;
  } catch (error) {
    console.error('Error deleting file from S3:', error);
    throw new AppError(`Failed to delete file from S3: ${error.message}`, 500);
  }
};

// Get file from S3
export const getFileFromS3 = async (key) => {
  try {
    const s3 = configureS3();
    
    const params = {
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key
    };
    
    // Get file from S3
    const data = await s3.getObject(params).promise();
    return data.Body;
  } catch (error) {
    console.error('Error getting file from S3:', error);
    throw new AppError(`Failed to get file from S3: ${error.message}`, 500);
  }
};

// Generate S3 URL for a file
export const getS3Url = (key) => {
  if (!key) return null;
  
  // If key is already a full URL, return it
  if (key.startsWith('http://') || key.startsWith('https://')) {
    return key;
  }
  
  // Otherwise, construct the S3 URL
  return `https://${process.env.AWS_S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
};
