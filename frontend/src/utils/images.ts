const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1200;
const WEBP_QUALITY = 0.82;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const getAccessoryImageUrl = (imagePath?: string | null) =>
  imagePath ? `http://${window.location.hostname}:5000${imagePath}` : undefined;

export const readAccessoryImage = async (file: File) => {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Choose a JPG, PNG, or WebP image.');
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error('Images must be 5 MB or smaller.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Could not decode the selected image.');
  }

  try {
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare the selected image.');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const optimizedImage = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        blob => blob ? resolve(blob) : reject(new Error('Could not optimize the selected image.')),
        'image/webp',
        WEBP_QUALITY
      );
    });

    if (optimizedImage.size > MAX_IMAGE_SIZE) {
      throw new Error('The optimized image is still too large. Choose a smaller image.');
    }

    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Could not read the optimized image.'));
        }
      };
      reader.onerror = () => reject(reader.error || new Error('Could not read the optimized image.'));
      reader.readAsDataURL(optimizedImage);
    });
  } finally {
    bitmap.close();
  }
};
