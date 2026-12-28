/**
 * ==============================================================================
 * MODULE HỘP THƯ GÓP Ý - LOGIC XỬ LÝ & TIỆN ÍCH (MAILBOX ACTIONS)
 * ==============================================================================
 * Tách riêng toàn bộ logic lưu trữ localStorage, validate/tạo bản ghi góp ý,
 * sinh mã QR, tải ảnh QR và chia sẻ liên kết.
 */

import QRCode from 'qrcode';
import { CitizenFeedback } from '../../types';
import { GOOGLE_FEEDBACK_FORM_URL } from '../../config/feedback';
import {
  DEFAULT_MAILBOX_FEEDBACKS,
  MAILBOX_QR_FILENAME,
  MAILBOX_STORAGE_KEYS,
  MailboxFormData,
} from './feedbackData';

export function loadSavedFeedbackUrl(): string {
  try {
    return localStorage.getItem(MAILBOX_STORAGE_KEYS.CUSTOM_URL) || GOOGLE_FEEDBACK_FORM_URL;
  } catch {
    return GOOGLE_FEEDBACK_FORM_URL;
  }
}

export function saveCustomFeedbackUrl(url: string): void {
  try {
    localStorage.setItem(MAILBOX_STORAGE_KEYS.CUSTOM_URL, url);
  } catch (err) {
    console.error('Error saving custom feedback URL:', err);
  }
}

export function resetCustomFeedbackUrl(): string {
  try {
    localStorage.removeItem(MAILBOX_STORAGE_KEYS.CUSTOM_URL);
  } catch {
    // ignore
  }
  return typeof window !== 'undefined' ? window.location.href : GOOGLE_FEEDBACK_FORM_URL;
}

export function loadSavedMailboxFeedbacks(): CitizenFeedback[] {
  try {
    const saved = localStorage.getItem(MAILBOX_STORAGE_KEYS.FEEDBACK_LIST);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback to default list
  }
  return DEFAULT_MAILBOX_FEEDBACKS;
}

export function persistMailboxFeedbacks(feedbackList: CitizenFeedback[]): void {
  try {
    localStorage.setItem(MAILBOX_STORAGE_KEYS.FEEDBACK_LIST, JSON.stringify(feedbackList));
  } catch (err) {
    console.error('Error saving mailbox feedbacks:', err);
  }
}

/**
 * Validate và khởi tạo bản ghi CitizenFeedback mới giữ nguyên toàn bộ keys
 */
export function buildCitizenFeedbackRecord(formData: MailboxFormData): CitizenFeedback | null {
  if (!formData.title.trim() || !formData.content.trim()) {
    return null;
  }

  return {
    id: `fb-${Date.now()}`,
    senderName: formData.isAnonymous
      ? 'Người dân ẩn danh'
      : formData.fullName.trim() || 'Người dân Phường Bình Tiên',
    isAnonymous: formData.isAnonymous,
    phone: formData.phone.trim() || undefined,
    email: formData.email.trim() || undefined,
    khuPho: formData.khuPho,
    category: formData.category,
    title: formData.title.trim(),
    content: formData.content.trim(),
    createdAt: new Date().toLocaleString('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    status: 'da_tiep_nhan',
  };
}

/**
 * Sinh ảnh QR Data URL từ đường dẫn hộp thư
 */
export async function generateMailboxQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 320,
    margin: 1.5,
    color: {
      dark: '#111827',
      light: '#ffffff',
    },
    errorCorrectionLevel: 'H',
  });
}

/**
 * Tải file ảnh QR về máy
 */
export function downloadMailboxQrImage(qrCodeDataUrl: string): void {
  if (!qrCodeDataUrl) return;
  const a = document.createElement('a');
  a.href = qrCodeDataUrl;
  a.download = MAILBOX_QR_FILENAME;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Chia sẻ đường dẫn hộp thư (Web Share API hoặc sao chép vào clipboard)
 */
export async function shareMailboxLink(feedbackUrl: string): Promise<void> {
  const shareData = {
    title: 'Hộp thư dân chủ cơ sở - Phường Bình Tiên',
    text: 'Lắng nghe ý kiến Nhân dân – Cùng xây dựng Phường Bình Tiên',
    url: feedbackUrl || window.location.href,
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch {
      navigator.clipboard.writeText(shareData.url);
    }
  } else {
    navigator.clipboard.writeText(shareData.url);
    alert('Đã sao chép liên kết Hộp thư dân chủ cơ sở vào bộ nhớ tạm!');
  }
}
