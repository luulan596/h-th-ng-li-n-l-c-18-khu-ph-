/**
 * ==============================================================================
 * TẦNG DỮ LIỆU (DATA ACCESS LAYER) - RELIGIOUS & BELIEF SITES SERVICE
 * ==============================================================================
 * Quản lý 40 cơ sở Tôn giáo (18) và Tín ngưỡng (22) tại Phường Bình Tiên.
 * Bảng Supabase riêng: `ton_giao_tin_nguong` (tách biệt hoàn toàn với 5 bảng cũ).
 */

import { ReligiousBeliefSite } from '../types';
import { getSupabase } from './supabaseClient';
import { ALL_RELIGIOUS_BELIEF_SITES } from '../data/religiousBeliefSitesData';

const LOCAL_STORAGE_KEY = 'mt_religious_belief_sites_v1';

export async function fetchAllReligiousBeliefSites(): Promise<ReligiousBeliefSite[]> {
  const supabase = getSupabase();

  if (supabase) {
    try {
      console.log('[ReligiousSiteService] Đang tải dữ liệu từ bảng: ton_giao_tin_nguong');
      const { data, error } = await supabase
        .from('ton_giao_tin_nguong')
        .select('*')
        .order('nhom_lon', { ascending: true })
        .order('stt', { ascending: true });

      if (error) {
        console.error('[ReligiousSiteService] Lỗi truy vấn ton_giao_tin_nguong:', error.message);
        throw error;
      }

      if (data && data.length > 0) {
        console.log(`[ReligiousSiteService] Đã tải thành công ${data.length} cơ sở Tôn giáo & Tín ngưỡng.`);
        const mapped: ReligiousBeliefSite[] = data.map((item: any, idx: number) => {
          const latVal = item.lat !== null && item.lat !== undefined && item.lat !== '' ? Number(item.lat) : null;
          const lngVal = item.lng !== null && item.lng !== undefined && item.lng !== '' ? Number(item.lng) : null;
          return {
            id: String(item.id || `rb-${idx + 1}`),
            stt: Number(item.stt || idx + 1),
            name: item.name || '',
            nhom_lon: item.nhom_lon === 'Cơ sở Tín ngưỡng' ? 'Cơ sở Tín ngưỡng' : 'Cơ sở Tôn giáo',
            loai_co_so: item.loai_co_so || 'Chùa',
            address: item.address || '',
            khu_pho: item.khu_pho || '',
            nguoi_chu_quan: item.nguoi_chu_quan || '',
            lien_he: item.lien_he || '',
            qr_url: item.qr_url || null,
            lat: latVal !== null && Number.isFinite(latVal) ? latVal : null,
            lng: lngVal !== null && Number.isFinite(lngVal) ? lngVal : null,
          };
        });

        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mapped));
        return mapped;
      }
    } catch (err: any) {
      console.error('[ReligiousSiteService] Exception fetchAllReligiousBeliefSites:', err?.message || err);
    }
  }

  // Fallback khi offline hoặc chưa cấu hình Supabase
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (saved) {
    try {
      const parsed: ReligiousBeliefSite[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // ignore
    }
  }

  return ALL_RELIGIOUS_BELIEF_SITES;
}
