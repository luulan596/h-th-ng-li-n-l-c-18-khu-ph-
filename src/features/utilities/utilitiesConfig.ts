/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - CẤU HÌNH, KIỂU DỮ LIỆU & HÀM TIỆN ÍCH VĂN BẢN
 * ==============================================================================
 * Giữ nguyên 100% khóa lưu trữ `STORAGE_KEY_LOCK`, cơ chế Bật/Khóa bảo trì
 * và các hàm chuẩn hóa ngày/năm ban hành văn bản.
 */

import { OfficialDocument } from '../../services';

export type UtilityTabKey =
  | 'THONG_KE'
  | 'LICH_CONG_TAC'
  | 'VAN_BAN'
  | 'Y_KIEN'
  | 'HO_TRO_KHO_KHAN';

export interface UtilitiesLockConfig {
  lichCongTac: boolean; // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
  vanBan: boolean; // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
  yKien: boolean; // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
}

export interface LockedNoticeInfo {
  title: string;
  desc?: string;
}

export interface DocumentFormState {
  title: string;
  code: string;
  issueDate: string;
  agency: string;
  category: string;
  customCategory: string;
  isCustomCategory: boolean;
  driveUrl: string;
  summary: string;
  isNew: boolean;
}

export const STORAGE_KEY_LOCK = 'mt_utilities_lock_config_v3_open';
export const SESSION_ACTIVE_UTILITY_KEY = 'mt_active_utility_tab';

export const BINH_DAN_HOC_VU_SO_URL =
  'https://binhdanhocvuso.gov.vn/courses/course-v1:MOET+KNS-ND+2026-1/course/';

export const BASE_DOC_CATEGORY_OPTIONS: string[] = [
  'Kế hoạch',
  'Hướng dẫn nghiệp vụ',
  'Thông báo',
  'Quyết định',
  'Công văn',
  'Biểu mẫu',
  'Báo cáo',
];

export function createDefaultDocForm(category = 'Kế hoạch'): DocumentFormState {
  return {
    title: '',
    code: '',
    issueDate: new Date().toISOString().split('T')[0],
    agency: 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
    category,
    customCategory: '',
    isCustomCategory: false,
    driveUrl: '',
    summary: '',
    isNew: true,
  };
}

export function getInitialLockConfig(): UtilitiesLockConfig {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_LOCK);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object') {
        return {
          lichCongTac: parsed.lichCongTac !== false,
          vanBan: parsed.vanBan !== false,
          yKien: parsed.yKien !== false,
        };
      }
    }
  } catch {
    // fallback to all open
  }
  return {
    lichCongTac: true,
    vanBan: true,
    yKien: true,
  };
}

export function saveLockConfig(config: UtilitiesLockConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY_LOCK, JSON.stringify(config));
  } catch (e) {
    console.error('Lỗi khi lưu cấu hình khóa:', e);
  }
}

export function toHtmlDateValue(rawDate: string): string {
  const m = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return rawDate;
  return new Date().toISOString().split('T')[0];
}

export function extractDocYear(dateStr?: string): string {
  if (!dateStr) return '';
  const match = dateStr.match(/\b(20\d{2}|19\d{2})\b/);
  return match ? match[1] : '';
}

export function getDocTimestamp(doc: OfficialDocument): number {
  if (doc.issueDate) {
    if (doc.issueDate.includes('/')) {
      const parts = doc.issueDate.split(' ')[0].split('/');
      if (parts.length === 3) {
        const t = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime();
        if (!isNaN(t)) return t;
      }
    } else {
      const t = new Date(doc.issueDate).getTime();
      if (!isNaN(t)) return t;
    }
  }
  return doc.created_at ? new Date(doc.created_at).getTime() : 0;
}

export function formatDocDate(dateStr?: string): string {
  if (!dateStr) return '';
  if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(dateStr)) {
    return dateStr.split(' ')[0];
  }
  try {
    const parts = dateStr.split('T')[0].split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
  } catch {
    // ignore
  }
  return dateStr;
}
