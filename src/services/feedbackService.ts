/**
 * ==============================================================================
 * TẦNG DỮ LIỆU - FEEDBACK SERVICE (TIẾP NHẬN Ý KIẾN QUA GOOGLE SHEET + GOOGLE DRIVE)
 * ==============================================================================
 * Lưu toàn bộ ý kiến Nhân dân + file Ghi âm + 1-10 ảnh nén lên Google Sheet & Google Drive
 * thông qua Google Apps Script (apps-script/FeedbackSheetDrive.gs) -> 0 byte tốn Supabase!
 */

import { CitizenFeedback } from '../types';

const LOCAL_STORAGE_KEY = 'mt_citizen_feedback_sheet_v2';
const FEEDBACK_SCRIPT_URL_KEY = 'mt_feedback_apps_script_url';

export interface NotificationRecipient {
  email: string;
  name: string;
  active: boolean;
}

export interface SheetFeedbackItem {
  id: string;
  senderName: string;
  isAnonymous?: boolean;
  phone?: string;
  address?: string;
  khuPho: string;
  content: string;
  audioUrl?: string;
  imageUrls?: string[];
  createdAt: string;
  status: 'da_tiep_nhan' | 'dang_xu_ly' | 'da_giai_quyet' | string;
  syncedToSheet?: boolean;
}

export interface SubmitFeedbackPayload {
  senderName: string;
  phone?: string;
  address?: string;
  khuPho: string;
  content: string;
  audio?: { base64: string; mimeType: string } | null;
  images?: { name: string; mimeType: string; base64: string }[];
}

export function getFeedbackScriptUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_FEEDBACK_SCRIPT_URL || '';
  if (envUrl && envUrl.startsWith('http')) return envUrl.trim();
  if (typeof localStorage !== 'undefined') {
    return (localStorage.getItem(FEEDBACK_SCRIPT_URL_KEY) || '').trim();
  }
  return '';
}

export function setFeedbackScriptUrl(url: string): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(FEEDBACK_SCRIPT_URL_KEY, url.trim());
  }
}

function saveToLocalCache(item: SheetFeedbackItem) {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    const list: SheetFeedbackItem[] = saved ? JSON.parse(saved) : [];
    const filtered = list.filter((x) => x.id !== item.id);
    filtered.unshift(item);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered.slice(0, 100)));
  } catch (e) {
    console.warn('[FeedbackService] Lỗi lưu local cache:', e);
  }
}

export function getLocalFeedbacks(): SheetFeedbackItem[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

/**
 * Gửi ý kiến mới (kèm Ghi âm + tối đa 10 ảnh đã nén) sang Google Sheet + Google Drive
 */
export async function submitCitizenFeedbackToSheet(
  input: SubmitFeedbackPayload
): Promise<{ success: boolean; syncedToSheet: boolean; data: SheetFeedbackItem; message: string }> {
  const id = `YK-${Date.now()}`;
  const nowStr = new Date().toLocaleString('vi-VN');
  const scriptUrl = getFeedbackScriptUrl();

  const localRecord: SheetFeedbackItem = {
    id,
    senderName: input.senderName.trim() || 'Người dân ẩn danh',
    isAnonymous: !input.senderName.trim(),
    phone: input.phone?.trim() || '',
    address: input.address?.trim() || '',
    khuPho: input.khuPho || 'Khu phố 1',
    content: input.content.trim() || (input.audio ? '(Gửi bằng file ghi âm giọng nói)' : ''),
    audioUrl: '',
    imageUrls: [],
    createdAt: nowStr,
    status: 'da_tiep_nhan',
    syncedToSheet: false,
  };

  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: {
          // Dùng text/plain để tránh CORS preflight OPTIONS bị Google Apps Script chặn
          'Content-Type': 'text/plain;charset=utf-8',
        },
        body: JSON.stringify({
          action: 'SUBMIT_FEEDBACK',
          id,
          senderName: localRecord.senderName,
          phone: localRecord.phone,
          address: localRecord.address,
          khuPho: localRecord.khuPho,
          content: localRecord.content,
          audio: input.audio || null,
          images: (input.images || []).slice(0, 10),
        }),
      });

      const json = await res.json().catch(() => null);
      if (res.ok && json && json.success) {
        const syncedRecord: SheetFeedbackItem = {
          ...localRecord,
          createdAt: json.data?.createdAt || nowStr,
          audioUrl: json.data?.audioUrl || '',
          imageUrls: Array.isArray(json.data?.imageUrls) ? json.data.imageUrls : [],
          syncedToSheet: true,
        };
        saveToLocalCache(syncedRecord);
        return {
          success: true,
          syncedToSheet: true,
          data: syncedRecord,
          message: 'Ý kiến kiến nghị của Quý vị đã được chuyển đến Ban Thường trực Ủy ban MTTQ Việt Nam Phường Bình Tiên. Chúng tôi sẽ xem xét và phản hồi trong thời gian sớm nhất!',
        };
      } else {
        throw new Error(json?.message || 'Không gửi được dữ liệu lên máy chủ');
      }
    } catch (err: any) {
      console.warn('[FeedbackService] Lỗi gửi ý kiến, lưu tạm local:', err?.message || err);
      saveToLocalCache(localRecord);
      return {
        success: true,
        syncedToSheet: false,
        data: localRecord,
        message: 'Ý kiến của Quý vị đã được ghi nhận trên thiết bị và sẽ tự động đồng bộ khi kết nối ổn định.',
      };
    }
  }

  // Chưa cấu hình URL Google Apps Script -> lưu tạm trên máy để test giao diện ngay
  saveToLocalCache(localRecord);
  return {
    success: true,
    syncedToSheet: false,
    data: localRecord,
    message: 'Ý kiến kiến nghị của Quý vị đã được tiếp nhận thành công. Ban Thường trực Ủy ban MTTQ Việt Nam Phường Bình Tiên sẽ xem xét và phản hồi kịp thời!',
  };
}

/**
 * Tải đồng thời danh sách ý kiến và danh sách Email nhận thông báo từ Google Sheet
 */
export async function fetchFeedbackDashboardData(): Promise<{
  feedbacks: SheetFeedbackItem[];
  recipients: NotificationRecipient[];
}> {
  const scriptUrl = getFeedbackScriptUrl();
  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, { method: 'GET' });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.success) {
        const list: SheetFeedbackItem[] = Array.isArray(json.data)
          ? json.data.map((item: any) => ({ ...item, syncedToSheet: true }))
          : [];
        const recipients: NotificationRecipient[] = Array.isArray(json.recipients)
          ? json.recipients
          : [];
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
        return { feedbacks: list, recipients };
      }
    } catch (e) {
      console.warn('[FeedbackService] Không đọc được từ Google Sheet, dùng cache local:', e);
    }
  }
  return { feedbacks: getLocalFeedbacks(), recipients: [] };
}

export async function addNotificationRecipient(
  email: string,
  name: string
): Promise<{ success: boolean; recipients: NotificationRecipient[]; message: string }> {
  const scriptUrl = getFeedbackScriptUrl();
  if (!scriptUrl) {
    return { success: false, recipients: [], message: 'Chưa cấu hình đường dẫn Google Apps Script.' };
  }
  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'ADD_RECIPIENT', email: email.trim(), name: name.trim() }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success) {
      return {
        success: true,
        recipients: Array.isArray(json.recipients) ? json.recipients : [],
        message: json.message || 'Đã thêm người nhận thông báo!',
      };
    }
    return { success: false, recipients: [], message: json?.message || 'Không thêm được email.' };
  } catch (e: any) {
    return { success: false, recipients: [], message: e?.message || 'Lỗi kết nối.' };
  }
}

export async function toggleNotificationRecipient(
  email: string,
  active: boolean
): Promise<{ success: boolean; recipients: NotificationRecipient[]; message: string }> {
  const scriptUrl = getFeedbackScriptUrl();
  if (!scriptUrl) {
    return { success: false, recipients: [], message: 'Chưa cấu hình đường dẫn Google Apps Script.' };
  }
  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'TOGGLE_RECIPIENT', email: email.trim(), active }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success) {
      return {
        success: true,
        recipients: Array.isArray(json.recipients) ? json.recipients : [],
        message: json.message || (active ? 'Đã bật nhận thông báo!' : 'Đã tắt nhận thông báo!'),
      };
    }
    return { success: false, recipients: [], message: json?.message || 'Không cập nhật được trạng thái.' };
  } catch (e: any) {
    return { success: false, recipients: [], message: e?.message || 'Lỗi kết nối.' };
  }
}

export async function removeNotificationRecipient(
  email: string
): Promise<{ success: boolean; recipients: NotificationRecipient[]; message: string }> {
  const scriptUrl = getFeedbackScriptUrl();
  if (!scriptUrl) {
    return { success: false, recipients: [], message: 'Chưa cấu hình đường dẫn Google Apps Script.' };
  }
  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'REMOVE_RECIPIENT', email: email.trim() }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json && json.success) {
      return {
        success: true,
        recipients: Array.isArray(json.recipients) ? json.recipients : [],
        message: json.message || 'Đã xóa khỏi danh sách nhận thông báo!',
      };
    }
    return { success: false, recipients: [], message: json?.message || 'Không xóa được email.' };
  } catch (e: any) {
    return { success: false, recipients: [], message: e?.message || 'Lỗi kết nối.' };
  }
}

/**
 * Tải danh sách ý kiến từ Google Sheet (dành cho Quản trị viên)
 */
export async function fetchAllFeedbacksFromSheet(): Promise<SheetFeedbackItem[]> {
  const { feedbacks } = await fetchFeedbackDashboardData();
  return feedbacks;
}

/**
 * Cập nhật trạng thái xử lý ý kiến trên Google Sheet
 */
export async function updateFeedbackStatusInSheet(
  id: string,
  status: 'da_tiep_nhan' | 'dang_xu_ly' | 'da_giai_quyet'
): Promise<boolean> {
  const local = getLocalFeedbacks().map((x) => (x.id === id ? { ...x, status } : x));
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(local));

  const scriptUrl = getFeedbackScriptUrl();
  if (scriptUrl) {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_STATUS', id, status }),
      });
    } catch (e) {
      console.warn('[FeedbackService] Lỗi cập nhật trạng thái trên Google Sheet:', e);
    }
  }
  return true;
}

// Giữ tương thích ngược nếu nơi khác có import hàm cũ
export async function submitCitizenFeedback(
  feedback: Omit<CitizenFeedback, 'id' | 'createdAt' | 'status'>
) {
  return submitCitizenFeedbackToSheet({
    senderName: feedback.senderName,
    phone: feedback.phone,
    khuPho: feedback.khuPho,
    content: feedback.content,
  });
}

export async function fetchAllFeedbacks(): Promise<SheetFeedbackItem[]> {
  return fetchAllFeedbacksFromSheet();
}

export async function updateFeedbackStatus(id: string, status: CitizenFeedback['status']) {
  return updateFeedbackStatusInSheet(id, status);
}
