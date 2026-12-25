/**
 * ==============================================================================
 * NÉN HÌNH ẢNH & CHUYỂN ĐỔI FILE GHI ÂM SANG BASE64 NGAY TRÊN TRÌNH DUYỆT
 * ==============================================================================
 * Giúp mỗi ảnh chụp điện thoại 4-5 MB tự nén xuống chỉ ~120-200 KB (chiều ngang tối đa 1280px)
 * để gửi qua Google Apps Script -> Google Drive siêu nhanh, không bao giờ bị timeout.
 */

export interface CompressedImagePayload {
  id: string;
  name: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
  sizeKB: number;
}

export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  quality = 0.72
): Promise<CompressedImagePayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Không đọc được ảnh ${file.name}`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Ảnh không hợp lệ: ${file.name}`));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ nén ảnh Canvas'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        const sizeKB = Math.round((base64.length * 3) / 4 / 1024);

        resolve({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: 'image/jpeg',
          base64,
          previewUrl: dataUrl,
          sizeKB,
        });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được dữ liệu ghi âm'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.readAsDataURL(blob);
  });
}
