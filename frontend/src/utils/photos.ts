const PHOTO_MAX_PX = 2048;
const THUMBNAIL_MAX_PX = 480;
const JPEG_QUALITY = 0.85;

/** A photo resized on this device and ready to upload. */
export interface PreparedPhoto {
  key: string;
  photo: Blob;
  thumbnail: Blob;
  /** Data URL of the thumbnail. */
  previewUrl: string;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the photo'))),
      'image/jpeg',
      JPEG_QUALITY,
    );
  });
}

function drawResized(image: HTMLImageElement, maxPx: number): HTMLCanvasElement {
  const scale = Math.min(1, maxPx / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  // JPEG has no transparency, which would otherwise turn black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Shrinks a photo and re-encodes it as JPEG, which also drops its metadata,
 * including where it was taken. Throws if the browser can't read the file.
 */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    const thumbnailCanvas = drawResized(image, THUMBNAIL_MAX_PX);
    const [photo, thumbnail] = await Promise.all([
      toBlob(drawResized(image, PHOTO_MAX_PX)),
      toBlob(thumbnailCanvas),
    ]);
    return {
      key: crypto.randomUUID(),
      photo,
      thumbnail,
      previewUrl: thumbnailCanvas.toDataURL('image/jpeg', JPEG_QUALITY),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
