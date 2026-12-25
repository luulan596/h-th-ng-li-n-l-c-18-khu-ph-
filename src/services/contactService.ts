/**
 * ==============================================================================
 * TẦNG DỮ LIỆU (DATA ACCESS LAYER) - CONTACT SERVICE
 * ==============================================================================
 * Quản lý danh bạ nhân sự Mặt trận 18 Khu phố và Ban Thường trực.
 * Bảng Supabase: `danh_ba` (hoặc fallback sang LocalStorage / Dữ liệu khởi tạo).
 */

import { Personnel, FilterState } from '../types';
import { getSupabase } from './supabaseClient';
import { INITIAL_PERSONNEL_DATA, BAN_THUONG_TRUC_DATA } from '../data/initialData';
import { removeVietnameseTones, isBanThuongTruc, isPartyOfficial } from '../utils/helpers';

const LOCAL_STORAGE_KEY = 'mt_personnel_data';

/**
 * Lấy toàn bộ danh sách nhân sự từ Supabase hoặc LocalStorage
 */
export async function fetchAllPersonnel(): Promise<Personnel[]> {
  const supabase = getSupabase();
  
  if (supabase) {
    try {
      console.log('[ContactService] Đang tải dữ liệu từ bảng: danh-ba');
      const { data, error } = await supabase
        .from('danh-ba')
        .select('*')
        .order('id', { ascending: true });

      if (error) {
        console.error('[ContactService] Lỗi khi truy vấn Supabase:', error.message, error.details);
        throw error;
      }

      if (data && data.length > 0) {
        console.log(`[ContactService] Đã tải thành công ${data.length} bản ghi nhân sự.`);
        // Map trường từ snake_case của database sang camelCase của frontend
        const mappedData: Personnel[] = data.map((item: any, index: number) => {
          const rawGender = String(item.gioi_tinh || item.gender || '').trim();
          const rawBirth = item.nam_sinh ?? item.namSinh ?? item.birth_year ?? '';
          const isMale = rawGender.toLowerCase() === 'nam';
          const isFemale = rawGender.toLowerCase() === 'nữ' || rawGender.toLowerCase() === 'nu';
          const namSinhNam = item.nam_sinh_nam || item.namSinhNam || (isMale && rawBirth ? rawBirth : '');
          const namSinhNu = item.nam_sinh_nu || item.namSinhNu || (isFemale && rawBirth ? rawBirth : '');

          return {
            id: String(item.id ?? `p-${index + 1}`),
            stt: Number(item.stt || index + 1),
            khuPho: item.khu_pho || item.khuPho || '',
            hoTen: item.ho_ten || item.hoTen || '',
            nam_sinh: rawBirth || namSinhNam || namSinhNu || '',
            namSinhNam,
            namSinhNu,
            gender: (isMale ? 'Nam' : isFemale ? 'Nữ' : (namSinhNam ? 'Nam' : namSinhNu ? 'Nữ' : '')) as Personnel['gender'],
            birthYear: String(rawBirth || namSinhNam || namSinhNu || ''),
            chucDanhMatTran: item.chuc_danh_mat_tran || item.chucDanhMatTran || 'Thành viên',
            chucDanhKhac: item.chuc_danh_khac || item.chucDanhKhac || '',
            diaChi: item.dia_chi || item.diaChi || '',
            soDienThoai: item.so_dien_thoai || item.soDienThoai || '',
            isCapUy: item.is_cap_uy ?? item.isCapUy ?? false,
            ghiChu: item.ghi_chu || item.ghiChu || '',
            dataWarning: item.data_warning || item.dataWarning || '',
          };
        });

        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mappedData));
        return mappedData;
      } else {
        console.warn('[ContactService] Bảng danh-ba rỗng hoặc không có dữ liệu.');
      }
    } catch (err: any) {
      console.error('[ContactService] Exception khi fetch data:', err.message || err);
    }
  }

  // Fallback: Đọc từ LocalStorage
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (saved) {
    try {
      const parsed: Personnel[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch (e) {
      console.error('[ContactService] Lỗi parse LocalStorage:', e);
    }
  }

  // Fallback cuối cùng: Trả về dữ liệu mẫu có sẵn
  return INITIAL_PERSONNEL_DATA;
}

/**
 * Lấy danh sách nhân sự Ban Thường trực Phường
 */
export async function getBanThuongTruc(): Promise<Personnel[]> {
  const all = await fetchAllPersonnel();
  return all.filter((p) => isBanThuongTruc(p));
}

/**
 * Lọc nhân sự theo Khu phố (1 - 18) hoặc Ban Thường trực
 */
export async function getPersonnelByKhuPho(khuPho: string): Promise<Personnel[]> {
  const all = await fetchAllPersonnel();
  if (!khuPho || khuPho === 'ALL') return all;
  return all.filter((p) => p.khuPho === khuPho);
}

/**
 * Bộ lọc nâng cao theo tiêu chí tìm kiếm, chức danh, giới tính, cấp ủy
 */
export function filterPersonnelList(list: Personnel[], filters: FilterState): Personnel[] {
  return list.filter((p) => {
    // 1. Tìm kiếm theo Tên, SĐT, Địa chỉ, Chức vụ
    if (filters.searchQuery.trim()) {
      const query = removeVietnameseTones(filters.searchQuery.toLowerCase().trim());
      const name = removeVietnameseTones(p.hoTen.toLowerCase());
      const phone = (p.soDienThoai || '').replace(/\D/g, '');
      const addr = removeVietnameseTones(p.diaChi.toLowerCase());
      const role = removeVietnameseTones((p.chucDanhKhac || '').toLowerCase());
      const mtRole = removeVietnameseTones((p.chucDanhMatTran || '').toLowerCase());
      const kp = removeVietnameseTones(p.khuPho.toLowerCase());

      const queryClean = query.replace(/\D/g, '');
      const matchesPhone = queryClean.length >= 3 && phone.includes(queryClean);
      const matchesText = name.includes(query) || addr.includes(query) || role.includes(query) || mtRole.includes(query) || kp.includes(query);

      if (!matchesText && !matchesPhone) return false;
    }

    // 2. Lọc theo Khu phố
    if (filters.selectedKhuPho !== 'ALL') {
      if (p.khuPho !== filters.selectedKhuPho) {
        return false;
      }
    }

    // 3. Lọc theo Chức danh Mặt trận
    if (filters.selectedChucDanh !== 'ALL') {
      if (filters.selectedChucDanh === 'BTT') {
        if (!isBanThuongTruc(p)) return false;
      } else if (filters.selectedChucDanh === 'TRUONG_BAN') {
        if (p.chucDanhMatTran?.toUpperCase() !== 'TRƯỞNG BAN') return false;
      } else if (filters.selectedChucDanh === 'PHO_BAN') {
        if (p.chucDanhMatTran?.toUpperCase() !== 'PHÓ TRƯỞNG BAN') return false;
      } else if (filters.selectedChucDanh === 'THANH_VIEN') {
        if (p.chucDanhMatTran?.toUpperCase() !== 'THÀNH VIÊN' && p.chucDanhMatTran) return false;
      }
    }

    // 4. Lọc theo Giới tính
    if (filters.selectedGender !== 'ALL') {
      const isNu = Boolean(p.namSinhNu || p.gender === 'Nữ');
      const isNam = Boolean(p.namSinhNam || p.gender === 'Nam');
      if (filters.selectedGender === 'NAM' && !isNam) return false;
      if (filters.selectedGender === 'NU' && !isNu) return false;
    }

    // 5. Lọc Cấp ủy Chi bộ
    if (filters.onlyCapUy) {
      if (!isPartyOfficial(p)) return false;
    }

    // 6. Lọc theo 9 Ngành / Tổ chức Đoàn thể
    if (filters.selectedDoanThe !== 'ALL') {
      const roleLower = (p.chucDanhKhac || '').toLowerCase();
      const mtRoleLower = (p.chucDanhMatTran || '').toLowerCase();
      
      if (filters.selectedDoanThe === 'BAN_THUONG_TRUC') {
        if (!isBanThuongTruc(p)) return false;
      } else if (filters.selectedDoanThe === 'CONG_AN') {
        if (!roleLower.includes('công an')) return false;
      } else if (filters.selectedDoanThe === 'QUAN_SU') {
        if (!roleLower.includes('quân sự')) return false;
      } else if (filters.selectedDoanThe === 'PHU_NU') {
        if (!roleLower.includes('phụ nữ')) return false;
      } else if (filters.selectedDoanThe === 'CUU_CHIEN_BINH') {
        if (!roleLower.includes('cựu chiến binh')) return false;
      } else if (filters.selectedDoanThe === 'DOAN_THANH_NIEN') {
        if (!roleLower.includes('đoàn') && !roleLower.includes('thanh niên')) return false;
      } else if (filters.selectedDoanThe === 'NGUOI_CAO_TUOI') {
        if (!roleLower.includes('người cao tuổi')) return false;
      } else if (filters.selectedDoanThe === 'CHU_THAP_DO') {
        if (!roleLower.includes('chữ thập đỏ')) return false;
      } else if (filters.selectedDoanThe === 'KHUYEN_HOC') {
        if (!roleLower.includes('khuyến học')) return false;
      }
    }

    return true;
  });
}

/**
 * Lưu hoặc cập nhật một bản ghi nhân sự
 */
export async function savePersonnel(person: Personnel): Promise<{ success: boolean; data?: Personnel; error?: any }> {
  const supabase = getSupabase();
  
  if (supabase) {
    try {
      const resolvedBirthYear = person.nam_sinh || person.namSinhNam || person.namSinhNu || person.birthYear || null;
      const resolvedGender = person.gender || (person.namSinhNam ? 'Nam' : person.namSinhNu ? 'Nữ' : null);
      const dbPayload = {
        khu_pho: person.khuPho || null,
        ho_ten: person.hoTen,
        nam_sinh: resolvedBirthYear ? String(resolvedBirthYear) : null,
        gioi_tinh: resolvedGender,
        chuc_danh_mat_tran: person.chucDanhMatTran || null,
        chuc_danh_khac: person.chucDanhKhac || null,
        dia_chi: person.diaChi || null,
        so_dien_thoai: person.soDienThoai || null,
      };

      console.log('[ContactService] Đang lưu dữ liệu cán bộ:', person.hoTen);

      const isNumericDbId = Boolean(person.id && /^\d+$/.test(String(person.id)));

      if (isNumericDbId) {
        const { data, error } = await supabase
          .from('danh-ba')
          .update(dbPayload)
          .eq('id', Number(person.id))
          .select()
          .single();
        if (error) {
          console.error('[ContactService] Lỗi khi UPDATE:', error.message);
          throw error;
        }
        return { success: true, data: { ...person, id: String(data.id) } };
      } else {
        // Bảng danh-ba dùng cột id bigint not-null không auto-increment -> tự tính nextId an toàn
        const { data: maxRows } = await supabase
          .from('danh-ba')
          .select('id')
          .order('id', { ascending: false })
          .limit(1);
        const nextId = (Number(maxRows?.[0]?.id) || 0) + 1;

        const { data, error } = await supabase
          .from('danh-ba')
          .insert([{ id: nextId, ...dbPayload }])
          .select()
          .single();
        if (error) {
          console.error('[ContactService] Lỗi khi INSERT:', error.message);
          throw error;
        }
        return { success: true, data: { ...person, id: String(data.id) } };
      }
    } catch (err: any) {
      console.error('[ContactService] Lỗi nghiêm trọng khi lưu dữ liệu:', err.message || err);
      return { success: false, error: err };
    }
  }

  // Local state update
  return { success: true, data: person };
}

/**
 * Xóa một bản ghi nhân sự
 */
export async function deletePersonnel(id: string): Promise<boolean> {
  const supabase = getSupabase();
  if (supabase) {
    try {
      console.log('[ContactService] Đang xóa cán bộ có ID:', id);
      const queryId = /^\d+$/.test(String(id)) ? Number(id) : id;
      const { error } = await supabase.from('danh-ba').delete().eq('id', queryId);
      if (error) {
        console.error('[ContactService] Lỗi khi DELETE:', error.message);
        throw error;
      }
      return true;
    } catch (e: any) {
      console.error('[ContactService] Lỗi xóa bản ghi trên Supabase:', e.message || e);
      return false;
    }
  }
  return true;
}
