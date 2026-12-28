/**
 * ==============================================================================
 * TẦNG DỮ LIỆU - ANALYTICS & DEVICE DETECTION SERVICE
 * ==============================================================================
 * 1. Tự gán mã thiết bị ẩn danh cố định (`TB-XXXX`) cho từng máy.
 * 2. Nhận diện chính xác:
 *    - Loại thiết bị: Điện thoại Android / iPhone - iPad / Máy tính Windows / Máy tính Mac
 *    - Chế độ mở: App đã cài (PWA) hay Trình duyệt web (Chrome, Safari, Zalo, Edge...)
 * 3. Ghi nhận & tổng hợp thống kê vào bảng riêng `usage_analytics` trên Supabase:
 *    - `app_open`: Lượt truy cập & cài đặt WebApp
 *    - `doc_view`: Lượt xem văn bản / hướng dẫn
 *    - `doc_download`: Lượt tải văn bản / hướng dẫn
 *    - `schedule_read`: Lượt click xem & đọc lịch họp / thông báo
 */

import { getSupabase } from './supabaseClient';

const DEVICE_ID_KEY = 'mt_anonymous_device_id_v1';
const SESSION_OPEN_LOGGED_KEY = 'mt_analytics_app_open_logged_v1';

export type AnalyticsEventType = 'app_open' | 'doc_view' | 'doc_download' | 'schedule_read';

export interface DeviceInfo {
  deviceId: string;
  deviceType: 'Điện thoại Android' | 'iPhone / iPad' | 'Máy tính Windows' | 'Máy tính Mac' | 'Thiết bị khác';
  installMode: 'App đã cài (PWA)' | 'Trình duyệt web';
  browser: string;
  isStandalone: boolean;
  isMobile: boolean;
}

export interface UsageAnalyticsRow {
  id: number;
  created_at: string;
  event_type: AnalyticsEventType;
  device_id: string;
  device_type: string;
  install_mode: string;
  browser: string;
  target_id: string;
  target_title: string;
}

export interface DocumentStatSummary {
  views: number;
  downloads: number;
  uniqueViewDevices: number;
  uniqueDownloadDevices: number;
}

export interface ScheduleStatSummary {
  reads: number;
  uniqueDevices: number;
}

/**
 * Lấy hoặc sinh mã thiết bị ẩn danh cố định cho máy hiện tại (VD: TB-8F3A)
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return 'TB-SERVER';
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.startsWith('TB-')) return existing;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const id = `TB-${code}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `TB-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }
}

/**
 * Nhận diện chi tiết thiết bị & chế độ cài đặt PWA
 */
export function detectDeviceInfo(): DeviceInfo {
  const deviceId = getOrCreateDeviceId();
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceId,
      deviceType: 'Thiết bị khác',
      installMode: 'Trình duyệt web',
      browser: 'Unknown',
      isStandalone: false,
      isMobile: false,
    };
  }

  const ua = navigator.userAgent || '';
  const platform = (navigator as any).userAgentData?.platform || navigator.platform || '';

  // 1. Nhận diện loại thiết bị
  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isWindows = /Win/i.test(platform) || /Windows/i.test(ua);
  const isMac = !isIOS && (/Mac/i.test(platform) || /Macintosh/i.test(ua));

  let deviceType: DeviceInfo['deviceType'] = 'Thiết bị khác';
  if (isAndroid) deviceType = 'Điện thoại Android';
  else if (isIOS) deviceType = 'iPhone / iPad';
  else if (isWindows) deviceType = 'Máy tính Windows';
  else if (isMac) deviceType = 'Máy tính Mac';

  // 2. Nhận diện chế độ App đã cài (PWA Standalone) hay Trình duyệt web
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    (navigator as any).standalone === true
  );
  const installMode: DeviceInfo['installMode'] = isStandalone
    ? 'App đã cài (PWA)'
    : 'Trình duyệt web';

  // 3. Nhận diện trình duyệt
  let browser = 'Trình duyệt khác';
  if (/Zalo/i.test(ua)) browser = 'Zalo';
  else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook';
  else if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/CocCoc/i.test(ua)) browser = 'Cốc Cốc';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/OPR|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';

  return {
    deviceId,
    deviceType,
    installMode,
    browser,
    isStandalone,
    isMobile: isAndroid || isIOS,
  };
}

/**
 * Ghi 1 sự kiện thống kê lên bảng `usage_analytics` trên Supabase (chạy ngầm, không làm chậm UI)
 */
export async function trackUsageEvent(
  eventType: AnalyticsEventType,
  targetId = '',
  targetTitle = ''
): Promise<void> {
  try {
    const supabase = getSupabase();
    if (!supabase) return;

    const info = detectDeviceInfo();
    await supabase.from('usage_analytics').insert({
      event_type: eventType,
      device_id: info.deviceId,
      device_type: info.deviceType,
      install_mode: info.installMode,
      browser: info.browser,
      target_id: String(targetId || ''),
      target_title: String(targetTitle || '').slice(0, 240),
    });
  } catch (err) {
    console.warn('[Analytics] Không ghi được sự kiện thống kê:', err);
  }
}

/**
 * Tự động ghi 1 lượt mở WebApp mỗi phiên (tránh spam khi F5 liên tục trong cùng 1 tab)
 */
export function trackAppOpenOncePerSession(): void {
  if (typeof window === 'undefined') return;
  try {
    if (sessionStorage.getItem(SESSION_OPEN_LOGGED_KEY)) return;
    sessionStorage.setItem(SESSION_OPEN_LOGGED_KEY, '1');
    trackUsageEvent('app_open', 'webapp', 'Mặt Trận Số Bình Tiên');
  } catch {
    trackUsageEvent('app_open', 'webapp', 'Mặt Trận Số Bình Tiên');
  }
}

/**
 * Lấy danh sách sự kiện thống kê từ Supabase (mặc định 2000 bản ghi mới nhất)
 */
export async function fetchUsageAnalytics(limit = 2000): Promise<UsageAnalyticsRow[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('usage_analytics')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) {
      console.warn('[Analytics] Lỗi đọc usage_analytics:', error);
      return [];
    }
    return (data || []) as UsageAnalyticsRow[];
  } catch (err) {
    console.warn('[Analytics] Ngoại lệ fetchUsageAnalytics:', err);
    return [];
  }
}

/**
 * Tổng hợp nhanh lượt Xem / Tải theo từng `target_id` văn bản (để hiển thị ngay trên danh sách văn bản)
 */
export async function fetchDocumentStatsMap(): Promise<Record<string, DocumentStatSummary>> {
  const supabase = getSupabase();
  if (!supabase) return {};
  try {
    const { data, error } = await supabase
      .from('usage_analytics')
      .select('event_type, target_id, device_id')
      .in('event_type', ['doc_view', 'doc_download'])
      .limit(5000);

    if (error || !data) return {};

    const viewDevices: Record<string, Set<string>> = {};
    const downloadDevices: Record<string, Set<string>> = {};
    const map: Record<string, DocumentStatSummary> = {};

    for (const row of data as any[]) {
      const id = String(row.target_id || '');
      if (!id) continue;
      if (!map[id]) {
        map[id] = { views: 0, downloads: 0, uniqueViewDevices: 0, uniqueDownloadDevices: 0 };
        viewDevices[id] = new Set();
        downloadDevices[id] = new Set();
      }
      if (row.event_type === 'doc_view') {
        map[id].views++;
        if (row.device_id) viewDevices[id].add(row.device_id);
      } else if (row.event_type === 'doc_download') {
        map[id].downloads++;
        if (row.device_id) downloadDevices[id].add(row.device_id);
      }
    }

    for (const id of Object.keys(map)) {
      map[id].uniqueViewDevices = viewDevices[id].size;
      map[id].uniqueDownloadDevices = downloadDevices[id].size;
    }

    return map;
  } catch {
    return {};
  }
}

/**
 * Tổng hợp nhanh số lượt & số thiết bị đã đọc theo từng lịch họp / thông báo
 */
export async function fetchScheduleStatsMap(): Promise<Record<string, ScheduleStatSummary>> {
  const supabase = getSupabase();
  if (!supabase) return {};
  try {
    const { data, error } = await supabase
      .from('usage_analytics')
      .select('target_id, device_id')
      .eq('event_type', 'schedule_read')
      .limit(5000);

    if (error || !data) return {};

    const devicesMap: Record<string, Set<string>> = {};
    const map: Record<string, ScheduleStatSummary> = {};

    for (const row of data as any[]) {
      const id = String(row.target_id || '');
      if (!id) continue;
      if (!map[id]) {
        map[id] = { reads: 0, uniqueDevices: 0 };
        devicesMap[id] = new Set();
      }
      map[id].reads++;
      if (row.device_id) devicesMap[id].add(row.device_id);
    }

    for (const id of Object.keys(map)) {
      map[id].uniqueDevices = devicesMap[id].size;
    }
    return map;
  } catch {
    return {};
  }
}

/**
 * Đọc danh sách thiết bị đang đăng ký Web Push kèm thông tin phân loại (đọc từ push_subscribers)
 */
export interface PushSubscriberDeviceSummary {
  id: number;
  createdAt: string;
  endpoint: string;
  deviceId: string;
  deviceType: string;
  installMode: string;
  browser: string;
}

export async function fetchPushSubscriberDevices(): Promise<PushSubscriberDeviceSummary[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('push_subscribers')
      .select('id, created_at, endpoint, subscription')
      .order('created_at', { ascending: false });

    if (error || !data) return [];

    return (data as any[]).map((row) => {
      const sub = typeof row.subscription === 'string'
        ? (() => { try { return JSON.parse(row.subscription); } catch { return {}; } })()
        : (row.subscription || {});
      const info = sub?.device_info || {};
      const ep = String(row.endpoint || '');

      // Fallback nhận diện cơ bản cho các thiết bị đăng ký trước đây chưa có device_info
      let fallbackType = 'Chưa xác định (bản cũ)';
      if (ep.includes('web.push.apple.com')) fallbackType = 'iPhone / iPad (Apple)';
      else if (ep.includes('fcm.googleapis.com')) fallbackType = 'Android / PC (Chrome)';

      return {
        id: row.id,
        createdAt: row.created_at || '',
        endpoint: ep,
        deviceId: info.deviceId || `OLD-${row.id}`,
        deviceType: info.deviceType || fallbackType,
        installMode: info.installMode || (ep.includes('web.push.apple.com') ? 'App đã cài (PWA)' : 'Chưa rõ (bản cũ)'),
        browser: info.browser || (ep.includes('web.push.apple.com') ? 'Safari' : 'Chrome'),
      };
    });
  } catch {
    return [];
  }
}
