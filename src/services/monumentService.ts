/**
 * ==============================================================================
 * TẦNG DỮ LIỆU (DATA ACCESS LAYER) - MONUMENT SERVICE (ĐỊA CHỈ ĐỎ)
 * ==============================================================================
 * Quản lý danh sách các Di tích Lịch sử, Địa chỉ đỏ, Địa điểm truyền thống
 * trên địa bàn Phường Bình Tiên và tự động xử lý link ảnh Google Drive / Supabase.
 * Bảng Supabase: `dia_chi_do`
 */

import { RedSite } from '../types';
import { getSupabase } from './supabaseClient';
import { INITIAL_RED_SITES_DATA } from '../data/initialData';

const LOCAL_STORAGE_KEY = 'mt_red_sites_data_v8';

/**
 * Hàm tiện ích: Chuyển đổi link ảnh Google Drive (nếu người dùng dán link chia sẻ thông thường)
 * sang direct image link hiển thị được trên thẻ <img> và modal.
 */
export function transformDriveImageUrl(url: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();

  // Kiểm tra link Google Drive
  if (trimmed.includes('drive.google.com') || trimmed.includes('docs.google.com')) {
    // 1. Dạng /file/d/FILE_ID/view
    const fileIdMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://drive.google.com/uc?export=view&id=${fileIdMatch[1]}`;
    }

    // 2. Dạng ?id=FILE_ID
    const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idParamMatch && idParamMatch[1]) {
      return `https://drive.google.com/uc?export=view&id=${idParamMatch[1]}`;
    }

    // 3. Dạng open?id=FILE_ID
    const openIdMatch = trimmed.match(/open\?id=([a-zA-Z0-9_-]+)/);
    if (openIdMatch && openIdMatch[1]) {
      return `https://drive.google.com/uc?export=view&id=${openIdMatch[1]}`;
    }
  }

  // Link Supabase Storage hoặc ảnh CDN thông thường
  return trimmed;
}

/**
 * Chuẩn hóa link thư mục tài liệu / video Google Drive
 */
export function formatDriveDocumentLink(url?: string): string {
  if (!url) return '';
  return url.trim();
}

/**
 * Lấy toàn bộ danh sách Địa chỉ đỏ từ Supabase hoặc LocalStorage
 */
export async function fetchAllRedSites(): Promise<RedSite[]> {
  const supabase = getSupabase();

  if (supabase) {
    try {
      console.log('[MonumentService] Đang tải dữ liệu từ bảng: diachido');
      const { data, error } = await supabase
        .from('diachido')
        .select('*')
        .order('id', { ascending: true });

      if (error) {
        console.error('[MonumentService] Lỗi khi truy vấn diachido:', error.message);
        throw error;
      }

      if (data && data.length > 0) {
        console.log(`[MonumentService] Đã tải thành công ${data.length} địa chỉ đỏ.`);
        const normalizeCategory = (raw?: string): string => {
          const val = String(raw || '').trim();
          if (!val) return 'Di tích Lịch sử';
          const upper = val.toUpperCase();
          if (upper === 'DI_TICH_CAP_THANH_PHO') return 'Di tích Lịch sử Cấp Thành phố';
          if (upper === 'DI_TICH_CAP_QUOC_GIA') return 'Di tích Lịch sử Cấp Quốc gia';
          if (upper === 'NHA_TRUYEN_THONG') return 'Nhà Truyền thống';
          return val.charAt(0).toUpperCase() + val.slice(1);
        };

        const parseGallery = (raw: any): string[] => {
          if (Array.isArray(raw)) return raw.filter(Boolean).map(transformDriveImageUrl);
          if (typeof raw === 'string' && raw.trim()) {
            try {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) return parsed.filter(Boolean).map(transformDriveImageUrl);
            } catch {
              return raw.split(/[,\n]+/).map(s => s.trim()).filter(Boolean).map(transformDriveImageUrl);
            }
          }
          return [];
        };

        const findDefaultFallback = (item: any, idx: number): RedSite | undefined => {
          const nameLower = String(item.ten_di_tich || item.name || '').toLowerCase();
          const idLower = String(item.id || '').toLowerCase();
          return (
            INITIAL_RED_SITES_DATA.find((def) => {
              if (def.id === item.id) return true;
              if (idLower === 'red-1' && def.id === 'red-site-1') return true;
              if (idLower === 'red-2' && def.id === 'red-site-2') return true;
              if (idLower === 'red-3' && def.id === 'red-site-3') return true;
              if (nameLower.includes('phạm văn chí') && def.name.toLowerCase().includes('phạm văn chí')) return true;
              if (nameLower.includes('người hoa') && def.name.toLowerCase().includes('người hoa')) return true;
              if ((nameLower.includes('hoa vận') || nameLower.includes('hầm in')) && def.name.toLowerCase().includes('hoa vận')) return true;
              return false;
            }) || INITIAL_RED_SITES_DATA[idx]
          );
        };

        const activeRows = data
          .filter((item: any) => item.is_active !== false)
          .sort((a: any, b: any) => (Number(a.sort_order) || 999) - (Number(b.sort_order) || 999));

        const mapped: RedSite[] = activeRows.map((item: any, idx: number) => {
          const def = findDefaultFallback(item, idx);
          const dbImg = transformDriveImageUrl(item.image_url || item.imageUrl || '');
          const finalImg = dbImg || def?.imageUrl || '/pham-van-chi.png';
          const dbGallery = parseGallery(item.gallery_images ?? item.galleryImages);
          const finalGallery = dbGallery.length > 0 ? dbGallery : (def?.galleryImages || [finalImg]);
          const lat = parseFloat(String(item.latitude ?? item.lat ?? item.toaDo?.lat ?? def?.toaDo.lat ?? 10.748).replace(',', '.'));
          const lng = parseFloat(String(item.longitude ?? item.lng ?? item.toaDo?.lng ?? def?.toaDo.lng ?? 106.650).replace(',', '.'));

          return {
            id: String(item.id || `red-${idx + 1}`),
            name: item.ten_di_tich || item.name || def?.name || '',
            category: normalizeCategory(item.phan_loai || item.category || item.loai_di_tich || def?.category),
            address: item.dia_chi || item.address || def?.address || '',
            khuPho: item.khu_pho || item.khuPho || '',
            summary: item.mo_ta || item.summary || item.tom_tat || def?.summary || '',
            detailedHistory: item.detailed_history || item.lich_su_chi_tiet || item.mo_ta || def?.detailedHistory || '',
            imageUrl: finalImg,
            galleryImages: finalGallery,
            image: finalImg,
            images: finalGallery,
            videoUrl: item.video_url || item.videoUrl || '',
            driveUrl: item.drive_url || item.driveUrl || '',
            toaDo: {
              lat: Number.isFinite(lat) ? lat : (def?.toaDo.lat || 10.748),
              lng: Number.isFinite(lng) ? lng : (def?.toaDo.lng || 106.650),
            },
            openHours: item.open_hours || item.openHours || def?.openHours || '07:30 - 17:00',
            ticketPrice: item.ticket_price || item.ticketPrice || def?.ticketPrice || 'Miễn phí',
            isFeatured: item.is_featured ?? item.isFeatured ?? def?.isFeatured ?? false,
          };
        });

        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mapped));
        return mapped;
      } else {
        console.warn('[MonumentService] Bảng diachido rỗng.');
      }
    } catch (err: any) {
      console.error('[MonumentService] Exception fetchAllRedSites:', err.message || err);
    }
  }

  // Fallback sang LocalStorage
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (saved) {
    try {
      const parsed: RedSite[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Tự động map và bổ sung các bản ghi mặc định nếu thiếu
        const existingIds = new Set(parsed.map((p) => p.id));
        const missingDefaults = INITIAL_RED_SITES_DATA.filter((item) => !existingIds.has(item.id));
        const fullList = [...parsed, ...missingDefaults].map((s) => ({
          ...s,
          imageUrl: transformDriveImageUrl(s.imageUrl),
          galleryImages: (s.galleryImages || []).map(transformDriveImageUrl),
        }));
        return fullList;
      }
    } catch (e) {
      console.error('[MonumentService] Lỗi parse LocalStorage:', e);
    }
  }

  // Fallback sang dữ liệu mẫu khởi tạo
  return INITIAL_RED_SITES_DATA.map((s) => ({
    ...s,
    imageUrl: transformDriveImageUrl(s.imageUrl),
    galleryImages: (s.galleryImages || []).map(transformDriveImageUrl),
  }));
}

/**
 * Lấy chi tiết một địa chỉ đỏ theo ID
 */
export async function getRedSiteById(id: string): Promise<RedSite | undefined> {
  const all = await fetchAllRedSites();
  return all.find((s) => s.id === id);
}

/**
 * Lưu hoặc cập nhật địa chỉ đỏ vào Supabase
 */
export async function saveRedSite(site: RedSite): Promise<boolean> {
  const supabase = getSupabase();

  if (supabase) {
    try {
      const payload = {
        ten_di_tich: site.name,
        phan_loai: site.category,
        dia_chi: site.address,
        mo_ta: site.summary || site.detailedHistory || null,
        image_url: site.imageUrl || null,
        gallery_images: site.galleryImages?.length ? JSON.stringify(site.galleryImages) : null,
        video_url: site.videoUrl || null,
        drive_url: site.driveUrl || null,
        latitude: String(site.toaDo.lat),
        longitude: String(site.toaDo.lng),
        is_featured: Boolean(site.isFeatured),
        is_active: true,
      };

      console.log('[MonumentService] Đang lưu địa chỉ đỏ:', site.name);
      const { error } = await supabase.from('diachido').upsert({ id: site.id, ...payload });
      if (error) {
        console.error('[MonumentService] Lỗi khi upsert diachido:', error.message);
        throw error;
      }
      return true;
    } catch (e: any) {
      console.error('[MonumentService] Lỗi lưu Supabase:', e.message || e);
      return false;
    }
  }

  return true;
}
