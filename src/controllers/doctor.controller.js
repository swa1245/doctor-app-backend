import Doctor from '../models/doctor.model.js';
import { catchAsync } from '../utils/catchAsync.js';
import AppError from '../utils/appError.js';
import { getFileUrl } from '../utils/fileUpload.js';
import { uploadLocalFileToImageKit, deleteFromImageKit } from '../utils/imagekitUpload.js';
import path from 'path';
import fs from 'fs';

// Get doctor profile
export const getMyProfile = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Find doctor by ID
  const doctor = await Doctor.findById(doctorId);
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      doctor
    }
  });
});

// Update doctor profile
export const updateProfile = catchAsync(async (req, res, next) => {
  // Since this route is now protected, req.user should always exist
  if (!req.user || !req.user.id) {
    return next(new AppError('Authentication required. Please log in again.', 401));
  }
  
  const doctorId = req.user.id;
  console.log(`Updating profile for doctor ID: ${doctorId}`);
  
  // Ensure email is included in the update data
  if (!req.body.email) {
    // Get the doctor's current email if not provided in request
    try {
      const currentDoctor = await Doctor.findById(doctorId).select('email');
      if (currentDoctor && currentDoctor.email) {
        req.body.email = currentDoctor.email;
        console.log(`Using existing email: ${currentDoctor.email}`);
      } else {
        return next(new AppError('Email is required for profile update', 400));
      }
    } catch (err) {
      return next(new AppError('Error retrieving doctor information', 500));
    }
  }
  
  // Fields that are not allowed to be updated directly
  const restrictedFields = ['password', 'passwordConfirm', 'role', 'active'];
  
  // Remove restricted fields from request body
  const updateData = { ...req.body };
  restrictedFields.forEach(field => delete updateData[field]);
  
  // If multipart files provided, handle uploads here (unified endpoint)
  try {
    const imageFile = req.files && req.files.image && req.files.image[0] ? req.files.image[0] : null;
    const signatureFile = req.files && req.files.signature && req.files.signature[0] ? req.files.signature[0] : null;
    const documentFile = req.files && req.files.document && req.files.document[0] ? req.files.document[0] : null;
    const medicalLicenseFile = req.files && req.files.medicalLicense && req.files.medicalLicense[0] ? req.files.medicalLicense[0] : null;
    let newDocument = null;

    // Profile image
    if (imageFile) {
      const fileExtension = path.extname(imageFile.originalname);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
      const folder = `/doctors/${doctorId}/profile-images`;
      const uploadRes = await uploadLocalFileToImageKit(
        imageFile.path,
        folder,
        `profile-${uniqueSuffix}${fileExtension}`,
        true
      );
      updateData.profileImageUrl = uploadRes.url;
      updateData.profileImage = true;
      updateData.profileImageFileId = uploadRes.fileId;
      try { fs.unlinkSync(imageFile.path); } catch {}
    }

    // Digital signature
    if (signatureFile) {
      const fileExtension = path.extname(signatureFile.originalname);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
      const folder = `/doctors/${doctorId}/signatures`;
      const uploadRes = await uploadLocalFileToImageKit(
        signatureFile.path,
        folder,
        `signature-${uniqueSuffix}${fileExtension}`,
        true
      );
      updateData.digitalSignature = uploadRes.url;
      updateData.signatureUploaded = true;
      updateData.signatureFileId = uploadRes.fileId;
      try { fs.unlinkSync(signatureFile.path); } catch {}
    }

    // Optional doctor document (e.g., degree/license/government-id)
    if (documentFile) {
      const documentType = req.body.documentType || 'other';
      const description = req.body.description || '';
      if (documentType === 'government-id' && !((documentFile.mimetype || '').startsWith('image/'))) {
        return next(new AppError('Government ID must be an image (JPG/PNG/WebP).', 400));
      }
      const fileExtension = path.extname(documentFile.originalname);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
      const folder = `/doctors/${doctorId}/documents/${documentType}`;
      const uploadRes = await uploadLocalFileToImageKit(
        documentFile.path,
        folder,
        `document-${uniqueSuffix}${fileExtension}`,
        true
      );
      newDocument = {
        name: `${documentType}-${uniqueSuffix}${fileExtension}`,
        originalName: documentFile.originalname,
        fileUrl: uploadRes.url,
        s3Key: uploadRes.fileId,
        fileType: documentFile.mimetype,
        fileSize: documentFile.size,
        documentType,
        description
      };
      if (documentType === 'government-id') {
        updateData.govtIdUploaded = true;
      }
      try { fs.unlinkSync(documentFile.path); } catch {}
    }

    // Optional medical license dedicated field
    if (medicalLicenseFile) {
      const documentType = 'medical-license';
      const description = req.body.licenseDescription || '';
      const fileExtension = path.extname(medicalLicenseFile.originalname);
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
      const folder = `/doctors/${doctorId}/documents/${documentType}`;
      const uploadRes = await uploadLocalFileToImageKit(
        medicalLicenseFile.path,
        folder,
        `medical-license-${uniqueSuffix}${fileExtension}`,
        true
      );
      newDocument = newDocument || {};
      const licenseDoc = {
        name: `${documentType}-${uniqueSuffix}${fileExtension}`,
        originalName: medicalLicenseFile.originalname,
        fileUrl: uploadRes.url,
        s3Key: uploadRes.fileId,
        fileType: medicalLicenseFile.mimetype,
        fileSize: medicalLicenseFile.size,
        documentType,
        description
      };
      // push separately to avoid overwriting previous newDocument if both provided
      await Doctor.findByIdAndUpdate(
        doctorId,
        { $push: { documents: licenseDoc }, $set: { medicalLicenseUploaded: true } },
        { new: true }
      );
      try { fs.unlinkSync(medicalLicenseFile.path); } catch {}
    }
  } catch (fileErr) {
    console.error('Unified profile upload error:', fileErr);
    return next(new AppError(`Failed to process uploaded files: ${fileErr.message}`, 400));
  }

  // Set profile as complete
  updateData.profileSetupComplete = true;
  
  // Find doctor by ID and update
  let doctor;
  try {
    // Always use authenticated user ID
    doctor = await Doctor.findByIdAndUpdate(doctorId, updateData, {
      new: true,
      runValidators: true
    });
    
    if (!doctor) {
      return next(new AppError('Doctor not found. Please log in again.', 404));
    }
    
    if (!doctor) {
      // If still no doctor, try to create a new one
      console.log('Doctor not found, creating new doctor profile');
      
      // Make sure we have the minimum required fields
      const newDoctorData = {
        ...updateData,
        email: req.body.email,
        password: req.body.password || 'defaultPassword123',
        mobile: req.body.mobile || `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        name: `${updateData.firstName || 'Doctor'} ${updateData.lastName || ''}`.trim()
      };
      
      doctor = await Doctor.create(newDoctorData);
      console.log('Created new doctor:', doctor.email);
    }
    // If we uploaded a new document, push it to documents array and refresh doctor
    if (typeof newDocument === 'object' && newDocument !== null) {
      await Doctor.findByIdAndUpdate(
        doctorId,
        { $push: { documents: newDocument } },
        { new: true }
      );
      doctor = await Doctor.findById(doctorId);
    }
  } catch (error) {
    console.error('Error updating/creating doctor:', error);
    return next(new AppError(`Database error: ${error.message}`, 500));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      doctor
    }
  });
});

// Update doctor availability
export const updateAvailability = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Update only the availability field
  const doctor = await Doctor.findByIdAndUpdate(
    doctorId,
    { availability: req.body.availability },
    {
      new: true,
      runValidators: true
    }
  );
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      doctor
    }
  });
});

// Update doctor's digital signature
export const updateDigitalSignature = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Check if signature URL is provided
  if (!req.body.signatureUrl) {
    return next(new AppError('Signature URL is required', 400));
  }
  
  // Update digital signature field
  const doctor = await Doctor.findByIdAndUpdate(
    doctorId,
    { 
      digitalSignature: req.body.signatureUrl,
      signatureUploaded: true 
    },
    {
      new: true,
      runValidators: true
    }
  );
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      doctor
    }
  });
});

// Update doctor's profile image with base64 data
export const updateProfileImage = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Check if profile image URL is provided
  if (!req.body.imageUrl) {
    return next(new AppError('Profile image URL is required', 400));
  }
  
  // Update profile image field
  const doctor = await Doctor.findByIdAndUpdate(
    doctorId,
    { 
      profileImageUrl: req.body.imageUrl,
      profileImage: true 
    },
    {
      new: true,
      runValidators: true
    }
  );
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      doctor
    }
  });
});

// Update doctor's profile image with file upload
export const updateProfileImageFile = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Check if file was uploaded
  if (!req.file) {
    return next(new AppError('No image file uploaded', 400));
  }
  
  try {
    const fileExtension = path.extname(req.file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const folder = `/doctors/${doctorId}/profile-images`;
    console.log('Uploading profile image to ImageKit...');
    console.log('File info:', {
      originalname: req.file.originalname,
      size: req.file.size,
      path: req.file.path
    });

    const uploadRes = await uploadLocalFileToImageKit(
      req.file.path,
      folder,
      `profile-${uniqueSuffix}${fileExtension}`,
      true
    );
    const fileUrl = uploadRes.url;
    const fileId = uploadRes.fileId;

    const doctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { 
        profileImageUrl: fileUrl,
        profileImage: true,
        profileImageFileId: fileId
      },
      {
        new: true,
        runValidators: true
      }
    );

    fs.unlinkSync(req.file.path);

    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    res.status(200).json({
      status: 'success',
      data: {
        doctor: {
          _id: doctor._id,
          profileImageUrl: doctor.profileImageUrl,
          profileImage: doctor.profileImage,
          profileSetupComplete: doctor.profileSetupComplete
        }
      }
    });
  } catch (error) {
    console.error('Error uploading profile image to ImageKit:', error);
    return next(new AppError(`Failed to upload profile image: ${error.message}`, 500));
  }
});

// Upload doctor's medical license with file upload (separate field like signature/image)
export const uploadMedicalLicenseFile = catchAsync(async (req, res, next) => {
  const doctorId = req.user.id;
  if (!req.file) {
    return next(new AppError('No medical license file uploaded', 400));
  }
  try {
    const fileExtension = path.extname(req.file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const folder = `/doctors/${doctorId}/documents/medical-license`;
    const uploadRes = await uploadLocalFileToImageKit(
      req.file.path,
      folder,
      `medical-license-${uniqueSuffix}${fileExtension}`,
      true
    );
    const fileUrl = uploadRes.url;
    const fileId = uploadRes.fileId;

    const licenseDoc = {
      name: `medical-license-${uniqueSuffix}${fileExtension}`,
      originalName: req.file.originalname,
      fileUrl,
      s3Key: fileId,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      documentType: 'medical-license',
      description: req.body.licenseDescription || ''
    };

    const doctor = await Doctor.findByIdAndUpdate(
      doctorId,
      {
        $push: { documents: licenseDoc },
        $set: {
          medicalLicenseUploaded: true,
          medicalLicenseUrl: fileUrl,
          medicalLicenseFileId: fileId
        }
      },
      { new: true }
    );

    try { fs.unlinkSync(req.file.path); } catch {}

    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    res.status(200).json({
      status: 'success',
      data: { doctor }
    });
  } catch (error) {
    console.error('Error uploading medical license to ImageKit:', error);
    return next(new AppError(`Failed to upload medical license: ${error.message}`, 500));
  }
});

// Update doctor's digital signature with file upload
export const updateDigitalSignatureFile = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Check if file was uploaded
  if (!req.file) {
    return next(new AppError('No signature file uploaded', 400));
  }
  
  try {
    const fileExtension = path.extname(req.file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const folder = `/doctors/${doctorId}/signatures`;
    console.log('Uploading digital signature to ImageKit...');
    console.log('File info:', {
      originalname: req.file.originalname,
      size: req.file.size,
      path: req.file.path
    });

    const uploadRes = await uploadLocalFileToImageKit(
      req.file.path,
      folder,
      `signature-${uniqueSuffix}${fileExtension}`,
      true
    );
    const fileUrl = uploadRes.url;
    const fileId = uploadRes.fileId;

    const doctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { 
        digitalSignature: fileUrl,
        signatureUploaded: true,
        signatureFileId: fileId
      },
      {
        new: true,
        runValidators: true
      }
    );

    fs.unlinkSync(req.file.path);

    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }

    res.status(200).json({
      status: 'success',
      data: {
        doctor
      }
    });
  } catch (error) {
    console.error('Error uploading digital signature to ImageKit:', error);
    return next(new AppError(`Failed to upload digital signature: ${error.message}`, 500));
  }
});

// Update doctor's digital signature with base64 data
export const updateDigitalSignatureBase64 = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Check if base64 data is provided
  if (!req.body.signatureBase64) {
    return next(new AppError('Signature base64 data is required', 400));
  }
  
  try {
    // Get file name and mime type from request or use defaults
    const fileName = req.body.fileName || 'signature.jpg';
    const mimeType = req.body.mimeType || 'image/jpeg';
    
    // Import required modules
    const fs = require('fs');
    const path = require('path');
    
    // Create signatures directory if it doesn't exist
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const signaturesDir = path.join(uploadsDir, 'signatures');
    if (!fs.existsSync(signaturesDir)) {
      fs.mkdirSync(signaturesDir, { recursive: true });
    }
    
    // Generate unique filename
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const fileExtension = fileName.split('.').pop() || 'jpg';
    const uniqueFileName = `signature-${uniqueSuffix}.${fileExtension}`;
    const filePath = path.join(signaturesDir, uniqueFileName);
    
    console.log(`Saving signature to signatures folder: ${filePath}`);
    
    // Convert base64 to buffer and save to file
    const buffer = Buffer.from(req.body.signatureBase64, 'base64');
    fs.writeFileSync(filePath, buffer);
    
    console.log(`Saved base64 signature to ${filePath}`);
    
    // Generate file URL with signature file type (filename only, not full path)
    const signatureUrl = getFileUrl(req, uniqueFileName, 'signature');
    
    console.log(`Base64 signature saved as: ${uniqueFileName}`);
    console.log(`Generated signature URL: ${signatureUrl}`);
    
    // Update digital signature field
    const doctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { 
        digitalSignature: signatureUrl,
        signatureUploaded: true 
      },
      {
        new: true,
        runValidators: true
      }
    );
    
    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }
    
    res.status(200).json({
      status: 'success',
      data: {
        doctor
      }
    });
  } catch (error) {
    console.error('Error processing base64 signature:', error);
    return next(new AppError(`Failed to process signature: ${error.message}`, 500));
  }
});

// Upload doctor document to ImageKit
export const uploadDocumentToS3 = catchAsync(async (req, res, next) => {
  console.log('==== DOCUMENT UPLOAD DEBUG ====');
  console.log('Request received for document upload');
  
  // Log request details
  console.log('Headers:', JSON.stringify(req.headers));
  console.log('Body keys:', Object.keys(req.body));
  console.log('Files:', req.file ? 'File present' : (req.files ? Object.keys(req.files) : 'No file'));
  
  // Get doctor ID from authenticated user
  const doctorId = req.user ? req.user.id : 'No user ID found';
  console.log('Doctor ID:', doctorId);
  
  // Check if file was uploaded (support single or fields)
  const incomingFile = req.file || (req.files && (req.files.document?.[0] || req.files.file?.[0]));
  if (!incomingFile) {
    console.log('ERROR: No file in request. req.file is undefined or null');
    console.log('Request content type:', req.headers['content-type']);
    console.log('Request body:', JSON.stringify(req.body));
    return next(new AppError('No document file uploaded', 400));
  }
  
  // Log file details
  console.log('File details:', {
    originalname: incomingFile.originalname,
    mimetype: incomingFile.mimetype,
    size: incomingFile.size,
    path: incomingFile.path
  });
  
  // Get document type and description from request body
  const documentType = req.body.documentType || 'other';
  const description = req.body.description || '';
  
  try {
    // Enforce image-only for government-id
    if (documentType === 'government-id' && !((incomingFile.mimetype || '').startsWith('image/'))) {
      return next(new AppError('Government ID must be an image (JPG/PNG/WebP).', 400));
    }
    const fileExtension = path.extname(incomingFile.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const folder = `/doctors/${doctorId}/documents/${documentType}`;
    const uploadRes = await uploadLocalFileToImageKit(
      incomingFile.path,
      folder,
      `document-${uniqueSuffix}${fileExtension}`,
      true
    );
    const fileUrl = uploadRes.url;
    const fileId = uploadRes.fileId;

    const newDocument = {
      name: `${documentType}-${uniqueSuffix}${fileExtension}`,
      originalName: incomingFile.originalname,
      fileUrl,
      s3Key: fileId,
      fileType: incomingFile.mimetype,
      fileSize: incomingFile.size,
      documentType,
      description
    };
    
    // Update doctor with new document and set govtIdUploaded when applicable
    const updateOps = { $push: { documents: newDocument } };
    if (documentType === 'government-id') {
      updateOps.$set = { govtIdUploaded: true };
    }
    const doctor = await Doctor.findByIdAndUpdate(
      doctorId,
      updateOps,
      { new: true }
    );
    
    if (!doctor) {
      return next(new AppError('Doctor not found', 404));
    }
    
    // Delete local file after successful upload
    fs.unlinkSync(incomingFile.path);
    
    res.status(200).json({
      status: 'success',
      data: {
        document: newDocument
      }
    });
  } catch (error) {
    console.error('Error uploading document to ImageKit:', error);
    return next(new AppError(`Failed to upload document: ${error.message}`, 500));
  }
});

// Get all doctor documents
export const getDocuments = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Find doctor by ID
  const doctor = await Doctor.findById(doctorId);
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: {
      documents: doctor.documents || []
    }
  });
});

// Delete doctor document
export const deleteDocument = catchAsync(async (req, res, next) => {
  // Get doctor ID from authenticated user
  const doctorId = req.user.id;
  
  // Get document ID from request params
  const documentId = req.params.documentId;
  
  if (!documentId) {
    return next(new AppError('Document ID is required', 400));
  }
  
  // Find doctor by ID
  const doctor = await Doctor.findById(doctorId);
  
  if (!doctor) {
    return next(new AppError('Doctor not found', 404));
  }
  
  // Find document in doctor's documents
  const document = doctor.documents.id(documentId);
  
  if (!document) {
    return next(new AppError('Document not found', 404));
  }
  
  try {
    // Delete file from ImageKit (we stored fileId in s3Key field)
    await deleteFromImageKit(document.s3Key);
    
    // Remove document from doctor's documents
    await Doctor.findByIdAndUpdate(
      doctorId,
      { $pull: { documents: { _id: documentId } } },
      { new: true }
    );
    
    res.status(200).json({
      status: 'success',
      message: 'Document deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting document:', error);
    return next(new AppError(`Failed to delete document: ${error.message}`, 500));
  }
});
