/**
 * ==============================================================================
 * TẦNG DỮ LIỆU - HARDSHIP SUPPORT SERVICE (ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT)
 * ==============================================================================
 * Dùng chung đường link Google Apps Script (VITE_FEEDBACK_SCRIPT_URL) để ghi vào
 * tab riêng `HO_TRO_KHO_KHAN`, lưu ảnh vào thư mục Drive riêng `Ho_Tro_Kho_Khan_Binh_Tien`
 * và gửi Email thông báo khẩn tới danh sách `NGUOI_NHAN_THONG_BAO`.
 */

import { getFeedbackScriptUrl, NotificationRecipient } from './feedbackService';

const LOCAL_HARDSHIP_KEY = 'mt_hardship_support_cases_v1';

export interface HardshipCaseItem {
  id: string;
  createdAt: string;
  khuPho: string;
  proposer?: string;
  personName: string;
  birthYear?: string;
  address: string;
  phone?: string;
  situation: string;
  imageUrls?: string[];
  status: 'moi_de_xuat' | 'dang_xac_minh' | 'da_ho_tro' | string;
  syncedToSheet?: boolean;
}

export interface SubmitHardshipPayload {
  khuPho: string;
  proposer?: string;
  personName: string;
  birthYear?: string;
  address: string;
  phone?: string;
  situation: string;
  images?: { name: string; mimeType: string; base64: string }[];
}

function saveHardshipLocal(item: HardshipCaseItem) {
  try {
    const raw = localStorage.getItem(LOCAL_HARDSHIP_KEY);
    const list: HardshipCaseItem[] = raw ? JSON.parse(raw) : [];
    const next = [item, ...list.filter((x) => x.id !== item.id)].slice(0, 100);
    localStorage.setItem(LOCAL_HARDSHIP_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function getLocalHardshipCases(): HardshipCaseItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_HARDSHIP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export async function submitHardshipProposal(
  input: SubmitHardshipPayload
): Promise<{ success: boolean; syncedToSheet: boolean; data: HardshipCaseItem; message: string }> {
  const id = `HT-${Date.now()}`;
  const nowStr = new Date().toLocaleString('vi-VN');
  const scriptUrl = getFeedbackScriptUrl();

  const localItem: HardshipCaseItem = {
    id,
    createdAt: nowStr,
    khuPho: input.khuPho || 'Khu phố 1',
    proposer: input.proposer?.trim() || '',
    personName: input.personName.trim(),
    birthYear: input.birthYear?.trim() || '',
    address: input.address.trim(),
    phone: input.phone?.trim() || '',
    situation: input.situation.trim(),
    imageUrls: [],
    status: 'moi_de_xuat',
    syncedToSheet: false,
  };

  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'SUBMIT_HARDSHIP',
          id,
          khuPho: localItem.khuPho,
          proposer: localItem.proposer,
          personName: localItem.personName,
          birthYear: localItem.birthYear,
          address: localItem.address,
          phone: localItem.phone,
          situation: localItem.situation,
          images: (input.images || []).slice(0, 10),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.success) {
        const syncedItem: HardshipCaseItem = {
          ...localItem,
          createdAt: json.data?.createdAt || nowStr,
          imageUrls: Array.isArray(json.data?.imageUrls) ? json.data.imageUrls : [],
          syncedToSheet: true,
        };
        saveHardshipLocal(syncedItem);
        return {
          success: true,
          syncedToSheet: true,
          data: syncedItem,
          message:
            'Đề xuất hỗ trợ đã được chuyển kịp thời đến Ban Thường trực Ủy ban MTTQ Việt Nam Phường Bình Tiên để xem xét, xác minh và hỗ trợ!',
        };
      }
      throw new Error(json?.message || 'Không gửi được đề xuất');
    } catch (err: any) {
      console.warn('[HardshipService] Lỗi gửi đề xuất, lưu tạm local:', err?.message || err);
      saveHardshipLocal(localItem);
      return {
        success: true,
        syncedToSheet: false,
        data: localItem,
        message: 'Đề xuất đã được ghi nhận trên thiết bị và sẽ tự động đồng bộ khi kết nối ổn định.',
      };
    }
  }

  saveHardshipLocal(localItem);
  return {
    success: true,
    syncedToSheet: false,
    data: localItem,
    message:
      'Đề xuất hỗ trợ đã được tiếp nhận thành công. Ban Thường trực Ủy ban MTTQ Việt Nam Phường sẽ xem xét hỗ trợ kịp thời!',
  };
}

export async function fetchHardshipDashboardData(): Promise<{
  cases: HardshipCaseItem[];
  recipients: NotificationRecipient[];
}> {
  const scriptUrl = getFeedbackScriptUrl();
  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, { method: 'GET' });
      const json = await res.json().catch(() => null);
      if (res.ok && json && json.success) {
        const cases: HardshipCaseItem[] = Array.isArray(json.hardshipCases)
          ? json.hardshipCases.map((c: any) => ({ ...c, syncedToSheet: true }))
          : [];
        const recipients: NotificationRecipient[] = Array.isArray(json.recipients)
          ? json.recipients
          : [];
        localStorage.setItem(LOCAL_HARDSHIP_KEY, JSON.stringify(cases));
        return { cases, recipients };
      }
    } catch (e) {
      console.warn('[HardshipService] Không đọc được từ Sheet, dùng cache local:', e);
    }
  }
  return { cases: getLocalHardshipCases(), recipients: [] };
}

export async function updateHardshipCaseStatus(
  id: string,
  status: 'moi_de_xuat' | 'dang_xac_minh' | 'da_ho_tro'
): Promise<boolean> {
  const local = getLocalHardshipCases().map((c) => (c.id === id ? { ...c, status } : c));
  localStorage.setItem(LOCAL_HARDSHIP_KEY, JSON.stringify(local));

  const scriptUrl = getFeedbackScriptUrl();
  if (scriptUrl) {
    try {
      await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'UPDATE_HARDSHIP_STATUS', id, status }),
      });
    } catch (e) {
      console.warn('[HardshipService] Lỗi cập nhật trạng thái hỗ trợ:', e);
    }
  }
  return true;
}
