/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - HÀM XỬ LÝ DỮ LIỆU, LIÊN KẾT CHỈ ĐƯỜNG & TẠO ICON MARKER
 * ==============================================================================
 * Tách riêng toàn bộ hàm logic thuần từ AdminMap.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% logic phân loại, tọa độ, đường dẫn Google Maps/Street View
 * và giao diện marker Leaflet.
 */

import L from 'leaflet';
import { Headquarters, RedSite, ReligiousBeliefSite } from '../../types';
import { getGoogleMapsDirLink } from '../../utils/helpers';
import { GOVERNMENT_CODES, MapPoint } from './mapConstants';

export function extractPhonesFromText(...texts: (string | undefined)[]): string[] {
  const found = new Set<string>();
  for (const t of texts) {
    if (!t) continue;
    const matches = t.match(/0\d{8,10}/g);
    if (matches) {
      matches.forEach((m) => found.add(m));
    }
  }
  return Array.from(found);
}

export function isGovernmentHq(hq: Headquarters): boolean {
  return (
    (hq.loaiTruSo as string) === 'CO_QUAN' ||
    (GOVERNMENT_CODES as readonly string[]).includes(String(hq.ma_tru_so || '').toUpperCase()) ||
    (!hq.khuPhoThuocVong && (hq.loaiTruSo as string) !== 'RED_SITE')
  );
}

export function getPointDisplayName(hq: Pick<Headquarters, 'tenTruSo' | 'id' | 'ma_tru_so'>): string {
  if (
    hq.tenTruSo === 'Ủy ban nhân dân Phường' ||
    hq.id === 'ubnd-phuong' ||
    hq.ma_tru_so === 'UBND'
  ) {
    return 'ĐẢNG ỦY - HĐND - UBND - UBMTTQVN PHƯỜNG';
  }
  return hq.tenTruSo;
}

export function redSiteToMapPoint(site: RedSite): MapPoint {
  return {
    id: site.id,
    tenTruSo: `🚩 ${site.name}`,
    loaiTruSo: 'RED_SITE' as any,
    diaChi: site.address,
    soDienThoai: '',
    gioLamViec: site.openHours || 'Tất cả các ngày trong tuần',
    canBoPhuTrach: site.category || 'Ban Quản lý Di tích',
    chucVuCanBo: 'Phụ trách',
    toaDo: site.toaDo || { lat: 10.7485, lng: 106.6521 },
    moTaChucNang: site.summary,
    hasExactCoords: true,
  };
}

export function religiousSiteToMapPoint(site: ReligiousBeliefSite): MapPoint {
  const isReligion = site.nhom_lon === 'Cơ sở Tôn giáo';
  const phones = extractPhonesFromText(site.nguoi_chu_quan, site.lien_he);
  const hasCoords = typeof site.lat === 'number' && typeof site.lng === 'number';
  return {
    id: site.id,
    tenTruSo: site.name,
    loaiTruSo: (isReligion ? 'RELIGIOUS' : 'BELIEF') as any,
    nhomLon: site.nhom_lon,
    loaiCoSo: site.loai_co_so,
    khuPhoThuocVong: site.khu_pho,
    diaChi: site.address,
    canBoPhuTrach: site.nguoi_chu_quan || '',
    lienHeText: site.lien_he || '',
    soDienThoai: phones[0] || '',
    qrUrl: site.qr_url,
    hasExactCoords: hasCoords,
    toaDo: hasCoords
      ? { lat: site.lat as number, lng: site.lng as number }
      : { lat: NaN, lng: NaN },
  };
}

export function hasValidCoordinates(point: Pick<MapPoint, 'toaDo'> | null | undefined): boolean {
  return Boolean(
    point?.toaDo && Number.isFinite(point.toaDo.lat) && Number.isFinite(point.toaDo.lng)
  );
}

export function getMapPointDirectionsUrl(point: MapPoint): string {
  if (point.qrUrl) return point.qrUrl;
  if (hasValidCoordinates(point)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${point.toaDo.lat},${point.toaDo.lng}`;
  }
  return getGoogleMapsDirLink(point.diaChi || point.tenTruSo);
}

export function getStreetViewUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

/**
 * Tạo custom Leaflet DivIcon cho từng nhóm điểm (giữ nguyên 100% màu sắc & biểu tượng gốc)
 */
export function createCustomMapIcon(hq: MapPoint, isSelected: boolean): L.DivIcon {
  const isRedSite = (hq.loaiTruSo as string) === 'RED_SITE';
  const isReligious = (hq.loaiTruSo as string) === 'RELIGIOUS';
  const isBelief = (hq.loaiTruSo as string) === 'BELIEF';
  const isGov =
    !isRedSite &&
    !isReligious &&
    !isBelief &&
    ((hq.loaiTruSo as string) === 'CO_QUAN' ||
      hq.loaiDiem === 'CO_QUAN' ||
      (GOVERNMENT_CODES as readonly string[]).includes(String(hq.ma_tru_so || '').toUpperCase()) ||
      !hq.khuPhoThuocVong);

  let bgColor = 'bg-red-600';
  let borderColor = 'border-amber-300';
  let iconHtml = '🏛️';

  if (isRedSite) {
    bgColor = 'bg-amber-600';
    borderColor = 'border-red-300';
    iconHtml = '<span class="text-base">🚩</span>';
  } else if (isReligious) {
    bgColor = 'bg-amber-700';
    borderColor = 'border-amber-200';
    const symbol =
      hq.loaiCoSo === 'Công giáo' || hq.loaiCoSo === 'Tin Lành'
        ? '✝️'
        : hq.loaiCoSo === 'Hồi giáo'
        ? '☪️'
        : '☸️';
    iconHtml = `<span class="text-sm">${symbol}</span>`;
  } else if (isBelief) {
    bgColor = hq.loaiCoSo === 'Đình, Đền thờ' ? 'bg-fuchsia-800' : 'bg-purple-700';
    borderColor = 'border-amber-300';
    iconHtml = `<span class="text-sm">${hq.loaiCoSo === 'Đình, Đền thờ' ? '🏮' : '⛩️'}</span>`;
  } else if (isGov) {
    bgColor = 'bg-blue-600';
    borderColor = 'border-amber-300';
    iconHtml = '<span class="text-base">🏛️</span>';
  } else {
    switch (hq.loaiTruSo) {
      case 'khu_pho': {
        bgColor = 'bg-red-700';
        borderColor = 'border-amber-400';
        const match = hq.tenTruSo.match(/\d+/) || hq.khuPhoThuocVong?.match(/\d+/);
        const kpNum = match ? match[0] : '';
        iconHtml = `
            <div class="flex flex-col items-center justify-center leading-none text-white select-none">
              <span class="text-[8px] font-black tracking-tighter text-amber-300 uppercase">KP</span>
              <span class="text-[11px] sm:text-xs font-black -mt-0.5">${kpNum}</span>
            </div>
          `;
        break;
      }
    }
  }

  const animClass = isSelected
    ? 'animate-selected-jump z-50 scale-125'
    : 'animate-pin-jump hover:scale-110';
  const ringClass = isSelected ? 'ring-3 sm:ring-4 ring-amber-400 shadow-xl' : 'shadow-md';

  const html = `
      <div class="relative group cursor-pointer ${animClass}">
        <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-full ${bgColor} border-2 ${borderColor} ${ringClass} flex items-center justify-center text-white overflow-hidden transition-transform">
          ${iconHtml}
        </div>
        <div class="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 sm:w-2 sm:h-2 ${bgColor} rotate-45 border-r border-b ${borderColor}"></div>
      </div>
    `;

  return L.divIcon({
    html,
    className: 'custom-leaflet-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
}
