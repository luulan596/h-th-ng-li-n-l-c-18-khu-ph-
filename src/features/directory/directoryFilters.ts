/**
 * ==============================================================================
 * MODULE DANH BẠ - LOGIC TÌM KIẾM, LỌC, SẮP XẾP & XUẤT CSV
 * ==============================================================================
 * Tách riêng hoàn toàn khỏi App.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% quy tắc tìm kiếm (1 từ, nhiều từ, SĐT, viết tắt kp11),
 * lọc đa tiêu chí (Thường trực, Chuyên viên, Lực lượng khác, Khu phố,
 * Chức danh, Giới tính, Cấp ủy, Đoàn thể) và sắp xếp ưu tiên chức danh + STT.
 */

import { Personnel, FilterState } from '../../types';
import {
  isBanThuongTruc,
  isChuyenVien,
  isKeyLeader,
  isDeputyLeader,
  isThanhVien,
  isPartyOfficial,
  isOtherForce,
  getOtherForceName,
  removeVietnameseTones,
} from '../../utils/helpers';

export type QuickFilterType =
  | 'ALL'
  | 'BTT'
  | 'CHUYEN_VIEN'
  | 'TRUONG_BAN'
  | 'PHO_BAN'
  | 'CAP_UY'
  | 'OTHER_FORCE';

export const DEFAULT_DIRECTORY_FILTERS: FilterState = {
  searchQuery: '',
  selectedKhuPho: 'ALL',
  selectedDoanThe: 'ALL',
  selectedChucDanh: 'ALL',
  selectedGender: 'ALL',
  onlyCapUy: false,
  sortBy: 'stt',
};

/**
 * Xác định thẻ thống kê nhanh nào đang được kích hoạt
 */
export function getActiveQuickFilterType(filters: FilterState): QuickFilterType {
  if (filters.selectedChucDanh === 'Chuyên viên' || filters.selectedDoanThe === 'CHUYEN_VIEN') {
    return 'CHUYEN_VIEN';
  }
  if (filters.selectedDoanThe === 'BAN_THUONG_TRUC') {
    return 'BTT';
  }
  if (filters.selectedChucDanh === 'Trưởng ban') {
    return 'TRUONG_BAN';
  }
  if (filters.selectedChucDanh === 'Phó Trưởng ban') {
    return 'PHO_BAN';
  }
  if (
    filters.selectedChucDanh === 'OTHER_FORCE' ||
    filters.selectedDoanThe === 'OTHER_FORCE' ||
    String(filters.selectedDoanThe || '').startsWith('FORCE:')
  ) {
    return 'OTHER_FORCE';
  }
  if (filters.onlyCapUy) {
    return 'CAP_UY';
  }
  return 'ALL';
}

/**
 * Cập nhật bộ lọc khi bấm vào 1 trong 7 thẻ thống kê nhanh
 */
export function applyQuickFilter(prev: FilterState, type: QuickFilterType): FilterState {
  if (type === 'ALL') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedChucDanh: 'ALL',
      selectedDoanThe: 'ALL',
      onlyCapUy: false,
    };
  }
  if (type === 'OTHER_FORCE') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedDoanThe: 'ALL',
      selectedChucDanh: prev.selectedChucDanh === 'OTHER_FORCE' ? 'ALL' : 'OTHER_FORCE',
      onlyCapUy: false,
    };
  }
  if (type === 'CHUYEN_VIEN') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedDoanThe: 'ALL',
      selectedChucDanh: prev.selectedChucDanh === 'Chuyên viên' ? 'ALL' : 'Chuyên viên',
      onlyCapUy: false,
    };
  }
  if (type === 'BTT') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedDoanThe: prev.selectedDoanThe === 'BAN_THUONG_TRUC' ? 'ALL' : 'BAN_THUONG_TRUC',
      selectedChucDanh: 'ALL',
      onlyCapUy: false,
    };
  }
  if (type === 'TRUONG_BAN') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedDoanThe: 'ALL',
      selectedChucDanh: prev.selectedChucDanh === 'Trưởng ban' ? 'ALL' : 'Trưởng ban',
      onlyCapUy: false,
    };
  }
  if (type === 'PHO_BAN') {
    return {
      ...prev,
      searchQuery: '',
      selectedKhuPho: 'ALL',
      selectedDoanThe: 'ALL',
      selectedChucDanh: prev.selectedChucDanh === 'Phó Trưởng ban' ? 'ALL' : 'Phó Trưởng ban',
      onlyCapUy: false,
    };
  }
  return {
    ...prev,
    searchQuery: '',
    selectedKhuPho: 'ALL',
    selectedDoanThe: 'ALL',
    selectedChucDanh: 'ALL',
    onlyCapUy: !prev.onlyCapUy,
  };
}

/**
 * Hợp nhất thay đổi bộ lọc từ FilterBar (tách biệt ô tìm kiếm và dropdown)
 */
export function mergeFilterChanges(prev: FilterState, newF: Partial<FilterState>): FilterState {
  const updated: FilterState = { ...prev, ...newF };

  // LOGIC TÁCH BIỆT: Nếu gõ tìm kiếm (có nội dung) -> reset tất cả các bộ lọc dropdown
  if (newF.searchQuery !== undefined && newF.searchQuery.trim() !== '') {
    updated.selectedKhuPho = 'ALL';
    updated.selectedDoanThe = 'ALL';
    updated.selectedChucDanh = 'ALL';
    updated.onlyCapUy = false;
    updated.selectedGender = 'ALL';
  }

  // LOGIC TÁCH BIỆT: Nếu chọn bất kỳ dropdown nào -> xóa trắng ô tìm kiếm
  if (
    newF.selectedKhuPho !== undefined ||
    newF.selectedDoanThe !== undefined ||
    newF.selectedChucDanh !== undefined ||
    newF.selectedGender !== undefined ||
    newF.onlyCapUy !== undefined
  ) {
    updated.searchQuery = '';
  }

  return updated;
}

/**
 * Lọc và sắp xếp danh sách nhân sự theo bộ lọc hiện tại
 */
export function filterAndSortPersonnel(
  personnelList: Personnel[],
  filters: FilterState
): Personnel[] {
  return personnelList
    .filter((p) => {
      // 0. BỘ LỌC CHUYÊN VIÊN: Khi bấm nút CHUYÊN VIÊN (selectedChucDanh === 'Chuyên viên' hoặc selectedDoanThe === 'CHUYEN_VIEN')
      const isFilterChuyenVien =
        filters.selectedChucDanh === 'Chuyên viên' || filters.selectedDoanThe === 'CHUYEN_VIEN';
      if (isFilterChuyenVien) {
        const cdRaw = String((p as any).chuc_danh_mat_tran || p.chucDanhMatTran || '');
        const cdkRaw = String((p as any).chuc_danh_khac || p.chucDanhKhac || '');
        const isCV =
          cdRaw.toLowerCase().includes('chuyên viên') ||
          cdRaw.toLowerCase().includes('chuyen vien') ||
          cdkRaw.toLowerCase().includes('chuyên viên') ||
          cdkRaw.toLowerCase().includes('chuyen vien') ||
          isChuyenVien(p) ||
          String(p.id || '').startsWith('cv-');

        if (!isCV) return false;

        // Bỏ qua điều kiện lọc Khu phố/Ngành đoàn thể (không ép khu_pho !== null)
        // Nếu có tìm kiếm thì lọc tiếp theo ô tìm kiếm
        if (filters.searchQuery.trim()) {
          const rawQ = filters.searchQuery.trim();
          const query = removeVietnameseTones(rawQ).toLowerCase();
          const nameClean = removeVietnameseTones(p.hoTen).toLowerCase();
          const phoneClean = String(p.soDienThoai || '').replace(/\D/g, '');
          const queryDigits = query.replace(/\D/g, '');
          const matchName = nameClean.includes(query);
          const matchPhone = queryDigits.length >= 3 && phoneClean.includes(queryDigits);
          if (!matchName && !matchPhone) return false;
        }

        return true;
      }

      // 0b. BỘ LỌC THƯỜNG TRỰC: Khi bấm nút ⭐ THƯỜNG TRỰC (selectedDoanThe === 'BAN_THUONG_TRUC' hoặc selectedChucDanh === 'Thường trực')
      const isFilterBTT =
        filters.selectedDoanThe === 'BAN_THUONG_TRUC' || filters.selectedChucDanh === 'Thường trực';
      if (isFilterBTT) {
        if (!isBanThuongTruc(p)) return false;

        // Bỏ qua điều kiện lọc Khu phố (không ép khu_pho !== null để hiện đủ 5 đồng chí Thường trực)
        if (filters.searchQuery.trim()) {
          const rawQ = filters.searchQuery.trim();
          const query = removeVietnameseTones(rawQ).toLowerCase();
          const nameClean = removeVietnameseTones(p.hoTen).toLowerCase();
          const phoneClean = String(p.soDienThoai || '').replace(/\D/g, '');
          const queryDigits = query.replace(/\D/g, '');
          const matchName = nameClean.includes(query);
          const matchPhone = queryDigits.length >= 3 && phoneClean.includes(queryDigits);
          if (!matchName && !matchPhone) return false;
        }

        return true;
      }

      // 0c. BỘ LỌC LỰC LƯỢNG KHÁC: Khi bấm nút LỰC LƯỢNG KHÁC hoặc chọn 1 lực lượng cụ thể trong dropdown
      const isFilterOtherForce =
        filters.selectedChucDanh === 'OTHER_FORCE' ||
        filters.selectedDoanThe === 'OTHER_FORCE' ||
        String(filters.selectedDoanThe || '').startsWith('FORCE:');
      if (isFilterOtherForce) {
        if (!isOtherForce(p)) return false;

        if (String(filters.selectedDoanThe || '').startsWith('FORCE:')) {
          const targetForce = String(filters.selectedDoanThe)
            .slice('FORCE:'.length)
            .trim()
            .toLowerCase();
          if (getOtherForceName(p).toLowerCase() !== targetForce) return false;
        }

        if (filters.selectedKhuPho !== 'ALL') {
          if (String(p.khuPho || '') !== filters.selectedKhuPho) return false;
        }

        if (filters.searchQuery.trim()) {
          const rawQ = filters.searchQuery.trim();
          const query = removeVietnameseTones(rawQ).toLowerCase();
          const nameClean = removeVietnameseTones(p.hoTen).toLowerCase();
          const forceClean = removeVietnameseTones(getOtherForceName(p)).toLowerCase();
          const phoneClean = String(p.soDienThoai || '').replace(/\D/g, '');
          const queryDigits = query.replace(/\D/g, '');
          const matchName = nameClean.includes(query) || forceClean.includes(query);
          const matchPhone = queryDigits.length >= 3 && phoneClean.includes(queryDigits);
          if (!matchName && !matchPhone) return false;
        }

        return true;
      }

      // 1. Nếu ô tìm kiếm có chữ -> CHỈ tìm theo Họ Tên, Số Điện Thoại hoặc Viết tắt Khu Phố
      if (filters.searchQuery.trim()) {
        const rawQ = filters.searchQuery.trim();
        const query = removeVietnameseTones(rawQ).toLowerCase();

        // a. TÌM THEO HỌ TÊN (Hỗ trợ cả tìm theo 1 từ lẫn tìm đầy đủ nhiều từ họ tên)
        const nameClean = removeVietnameseTones(p.hoTen).toLowerCase();
        const queryWords = query.split(/\s+/).filter(Boolean);
        let matchName = false;
        if (queryWords.length > 1) {
          matchName = nameClean.includes(query);
        } else {
          const nameWords = nameClean.split(/\s+/).filter(Boolean);
          matchName = nameWords.some((word) => {
            if (word === query) return true;
            if (word.startsWith(query)) {
              if (query === 'huy' && word === 'huynh') return false;
              return true;
            }
            return false;
          });
        }

        // b. TÌM THEO SỐ ĐIỆN THOẠI
        const phoneClean = String(p.soDienThoai || '').replace(/\D/g, '');
        const queryDigits = query.replace(/\D/g, '');
        const matchPhone = queryDigits.length >= 3 && phoneClean.includes(queryDigits);

        // c. TÌM THEO VIẾT TẮT KHU PHỐ
        const kpMatch = query.match(/^kp\s*0?(\d+)$/);
        let matchKhuPho = false;
        if (kpMatch) {
          const kpNum = kpMatch[1];
          const pKP = String(p.khuPho || '').replace(/\D/g, '');
          matchKhuPho = pKP === kpNum;
        }

        if (!matchName && !matchPhone && !matchKhuPho) {
          return false;
        }
      }

      // 2. Khu Phố / Đơn vị
      if (filters.selectedKhuPho !== 'ALL') {
        if (String(p.khuPho || '') !== filters.selectedKhuPho || isBanThuongTruc(p)) return false;
      }

      // 3. Chức danh Mặt trận
      if (filters.selectedChucDanh !== 'ALL') {
        if (filters.selectedChucDanh === 'Chủ tịch' && !isBanThuongTruc(p)) return false;
        if (filters.selectedChucDanh === 'Thường trực' && !isBanThuongTruc(p)) return false;
        if (filters.selectedChucDanh === 'Trưởng ban' && !isKeyLeader(p)) return false;
        if (filters.selectedChucDanh === 'Phó Trưởng ban' && !isDeputyLeader(p)) return false;
        if (filters.selectedChucDanh === 'Thành viên' && !isThanhVien(p)) return false;
      }

      // 4. Giới tính
      if (filters.selectedGender && filters.selectedGender !== 'ALL') {
        const g = String(p.gender || (p.namSinhNam ? 'Nam' : p.namSinhNu ? 'Nữ' : ''));
        if (g !== filters.selectedGender) return false;
      }

      // 5. Cấp ủy Chi bộ
      if (filters.onlyCapUy && !isPartyOfficial(p)) {
        return false;
      }

      // 6. Ngành / Đoàn thể
      if (filters.selectedDoanThe !== 'ALL') {
        if (filters.selectedDoanThe === 'BAN_THUONG_TRUC') {
          if (!isBanThuongTruc(p)) return false;
        } else {
          const other = removeVietnameseTones(p.chucDanhKhac || '').toLowerCase();

          const orgKeywords: Record<string, string[]> = {
            PHU_NU: ['phu nu'],
            CUU_CHIEN_BINH: ['cuu chien binh'],
            DOAN_THANH_NIEN: ['doan thanh nien', 'chi doan'],
            NGUOI_CAO_TUOI: ['nguoi cao tuoi'],
            CHU_THAP_DO: ['chu thap do'],
            KHUYEN_HOC: ['khuyen hoc'],
          };

          const keywords = orgKeywords[filters.selectedDoanThe];
          if (keywords) {
            if (!keywords.some((kw) => other.includes(kw))) return false;
          } else {
            const target = removeVietnameseTones(String(filters.selectedDoanThe || '').toLowerCase());
            if (!other.includes(target)) return false;
          }
        }
      }

      return true;
    })
    .sort((a, b) => {
      const getRolePriority = (person: Personnel) => {
        if (isBanThuongTruc(person)) return 0;
        if (isChuyenVien(person)) return 1;
        if (isKeyLeader(person)) return 2;
        if (isDeputyLeader(person)) return 3;
        if (isOtherForce(person)) return 5;
        return 4;
      };
      const roleDiff = getRolePriority(a) - getRolePriority(b);
      if (roleDiff !== 0) return roleDiff;

      const sttA = Number(a.stt) || 0;
      const sttB = Number(b.stt) || 0;
      return sttA - sttB;
    });
}

/**
 * Xuất danh sách nhân sự đang lọc ra file CSV UTF-8 BOM
 */
export function exportPersonnelToCsv(filteredPersonnelList: Personnel[]): void {
  const headers = [
    'STT',
    'Họ và tên',
    'Năm sinh Nam',
    'Năm sinh Nữ',
    'Chức danh Mặt trận',
    'Chức danh kiêm nhiệm',
    'Địa chỉ',
    'Số điện thoại',
    'Khu phố',
  ];
  const rows = filteredPersonnelList.map((p) => [
    p.stt,
    `"${p.hoTen}"`,
    p.namSinhNam || '',
    p.namSinhNu || '',
    `"${p.chucDanhMatTran}"`,
    `"${p.chucDanhKhac || ''}"`,
    `"${p.diaChi}"`,
    `"'${p.soDienThoai}"`,
    `"${p.khuPho}"`,
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'Danh_sach_Mat_tran_18_Khu_pho.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
