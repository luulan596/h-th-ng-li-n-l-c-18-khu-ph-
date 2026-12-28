/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - DANH SÁCH THẺ 18 CƠ SỞ TÔN GIÁO (RELIGIOUS DIRECTORY LIST)
 * ==============================================================================
 * Giữ nguyên 100% hiển thị toàn bộ danh sách Cơ sở Tôn giáo bên dưới bản đồ,
 * không tự ý lọc bớt, giữ nguyên nút gọi điện, nút 360° và nút Chỉ đường.
 */

import React from 'react';
import { MapPin, Phone, Eye, Navigation } from 'lucide-react';
import { formatPhoneNumber, getGoogleMapsDirLink } from '../../utils/helpers';
import { MapPoint } from './mapConstants';
import { extractPhonesFromText, getStreetViewUrl, hasValidCoordinates } from './mapHelpers';

export interface ReligiousDirectoryListProps {
  religiousList: MapPoint[];
  selectedHqId?: string | null;
  onSelectSite: (site: MapPoint) => void;
}

export const ReligiousDirectoryList: React.FC<ReligiousDirectoryListProps> = ({
  religiousList,
  selectedHqId,
  onSelectSite,
}) => {
  return (
    <div className="border-t border-slate-200 bg-slate-50 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
          Danh sách Cơ sở Tôn giáo ({religiousList.length})
        </h3>
        <span className="text-[10px] font-semibold text-slate-500">
          Chạm vào thẻ để mở chi tiết &amp; gọi điện
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-1">
        {religiousList.map((site) => {
          const phones = extractPhonesFromText(
            site.soDienThoai,
            site.canBoPhuTrach,
            site.lienHeText
          );
          const isSelected = selectedHqId === site.id;
          return (
            <div
              key={site.id}
              onClick={() => onSelectSite(site)}
              className={`p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                isSelected
                  ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-400 shadow-xs'
                  : 'bg-white border-slate-200 hover:border-amber-300 hover:bg-amber-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                    {site.loaiCoSo}
                  </span>
                  <span className="text-[9.5px] font-bold text-slate-500">
                    {site.khuPhoThuocVong}
                  </span>
                </div>
                <p className="font-bold text-slate-900 leading-snug">{site.tenTruSo}</p>
                <p className="text-[11px] text-slate-600 flex items-start gap-1">
                  <MapPin className="w-3 h-3 text-red-600 shrink-0 mt-0.5" />
                  <span>{site.diaChi}</span>
                </p>
                {site.canBoPhuTrach && (
                  <p className="text-[10.5px] text-slate-600 line-clamp-2">{site.canBoPhuTrach}</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                {phones[0] ? (
                  <a
                    href={`tel:${phones[0]}`}
                    onClick={(e) => e.stopPropagation()}
                    className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1"
                  >
                    <Phone className="w-2.5 h-2.5" />
                    <span>{formatPhoneNumber(phones[0])}</span>
                  </a>
                ) : (
                  <span className="text-[10px] text-slate-400 italic">Chưa có SĐT</span>
                )}
                <div className="flex items-center gap-1.5">
                  {hasValidCoordinates(site) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        window.open(
                          getStreetViewUrl(site.toaDo.lat, site.toaDo.lng),
                          '_blank',
                          'noopener,noreferrer'
                        );
                      }}
                      className="px-2 py-1 bg-sky-100 hover:bg-sky-200 text-sky-900 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Mở Google Street View 360°"
                    >
                      <Eye className="w-2.5 h-2.5" />
                      <span>360°</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(
                        getGoogleMapsDirLink(site.diaChi || site.tenTruSo),
                        '_blank',
                        'noopener,noreferrer'
                      );
                    }}
                    className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Navigation className="w-2.5 h-2.5" />
                    <span>Chỉ đường</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
