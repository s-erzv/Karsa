import imageCompression from 'browser-image-compression';
import { supabase } from './supabase';

/**
 * Compresses an image file and uploads it to Supabase Storage.
 * Handles both images (with compression) and other file types.
 * 
 * @param file - The original File object to upload.
 * @param folderPath - Target directory path within the 'proofs' bucket.
 * @returns {Promise<string | null>} - The public URL of the uploaded file or null.
 */
export const compressAndUpload = async (
  file: File,
  folderPath: string
): Promise<string | null> => {
  if (!file) return null;

  let fileToUpload: File = file;

  // Apply compression for image files to optimize storage and loading speed
  if (file.type.startsWith('image/')) {
    try {
      const compressedBlob = await imageCompression(file, {
        maxSizeMB: 0.8,
        maxWidthOrHeight: 1280,
        useWebWorker: true,
      });

      fileToUpload = new File([compressedBlob], file.name, {
        type: compressedBlob.type || file.type,
        lastModified: Date.now(),
      });
    } catch (compressionError) {
      console.warn("Image compression failed, uploading original file instead:", compressionError);
    }
  }

  // Generate a unique file name to avoid collisions
  const fileExtension = file.name.split('.').pop();
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExtension}`;

  // Sanitize path: remove leading/trailing slashes
  const sanitizedFolderPath = folderPath.replace(/^\/|\/$/g, '');
  const destinationPath = `${sanitizedFolderPath}/${uniqueName}`;

  // Upload to 'proofs' bucket
  const { error: uploadError } = await supabase.storage
    .from('proofs')
    .upload(destinationPath, fileToUpload, {
      contentType: fileToUpload.type,
    });

  if (uploadError) {
    console.error("Supabase storage upload error:", uploadError);
    throw uploadError;
  }

  // Retrieve the public URL for the uploaded asset
  const { data } = supabase.storage
    .from('proofs')
    .getPublicUrl(destinationPath);

  return data.publicUrl;
}
