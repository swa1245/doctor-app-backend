import ImageKit from 'imagekit';
import fs from 'fs';
import path from 'path';
import AppError from './appError.js';

// Initialize ImageKit client
const getImageKit = () => {
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT || process.env.IMAGEKIT_URL_ENPOINT;

  if (!publicKey || !privateKey || !urlEndpoint) {
    throw new Error('ImageKit environment variables are not properly configured');
  }

  return new ImageKit({ publicKey, privateKey, urlEndpoint });
};

export const uploadLocalFileToImageKit = async (
  localFilePath,
  folder,
  fileName = null,
  useUniqueFileName = true
) => {
  try {
    const imagekit = getImageKit();
    const fileBuffer = fs.readFileSync(localFilePath);

    const name = fileName || path.basename(localFilePath);

    const res = await imagekit.upload({
      file: fileBuffer,
      fileName: name,
      folder,
      useUniqueFileName,
    });

    return {
      url: res.url,
      fileId: res.fileId,
      name: res.name,
      size: res.size,
      filePath: res.filePath,
      height: res.height,
      width: res.width,
      thumbnailUrl: res.thumbnailUrl,
    };
  } catch (error) {
    console.error('Error uploading file to ImageKit:', error);
    throw new AppError(`Failed to upload file: ${error.message}`, 500);
  }
};

export const deleteFromImageKit = async (fileId) => {
  try {
    const imagekit = getImageKit();
    await imagekit.deleteFile(fileId);
    return true;
  } catch (error) {
    console.error('Error deleting file from ImageKit:', error);
    throw new AppError(`Failed to delete file: ${error.message}`, 500);
  }
};

export const uploadBufferToImageKit = async (
  buffer,
  folder,
  fileName,
  useUniqueFileName = true
) => {
  try {
    const imagekit = getImageKit();
    const res = await imagekit.upload({
      file: buffer,
      fileName,
      folder,
      useUniqueFileName,
    });
    return {
      url: res.url,
      fileId: res.fileId,
      name: res.name,
      size: res.size,
      filePath: res.filePath,
      height: res.height,
      width: res.width,
      thumbnailUrl: res.thumbnailUrl,
    };
  } catch (error) {
    console.error('Error uploading buffer to ImageKit:', error);
    throw new AppError(`Failed to upload file: ${error.message}`, 500);
  }
};


