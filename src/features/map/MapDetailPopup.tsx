/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - POPUP CHI TIẾT NỔI TRÊN BẢN ĐỒ (MAP DETAIL POPUP)
 * ==============================================================================
 * Giữ nguyên 100% class CSS, nút Gọi điện, nút Chỉ đường (Link gốc / Tọa độ)
 * và nút XEM PHỐ 360° (STREET VIEW) cho Cơ sở Tín ngưỡng & Tôn giáo.
 */

import React from 'react';
import { MapPin, User, Phone, Navigation, ExternalLink, Eye } from 'lucide-react';
import { formatPhoneNumber } from '../../utils/helpers';
import { MapPoint } from './mapConstants';
import {
  extractPhonesFromText,
  getMapPointDirectionsUrl,
  getPointDisplayName,
  getStreetViewUrl,
  hasValidCoordinates,
} from './mapHelpers';

export interface MapDetailPopupProps {
  selectedHq: MapPoint | null;
  onClose: () => void;
}

export const MapDetailPopup: React.FC<MapDetailPopupProps> = ({ selectedHq, onClose }) => {
  if (!selectedHq) return null;

  const phones = extractPhonesFromText(
    selectedHq.soDienThoai,
    selectedHq.canBoPhuTrach,
    selectedHq.lienHeText
  );

  return (
    <div className="absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-[360px] z-20 bg-white rounded-xl p-2.5 sm:p-3.5 shadow-2xl border border-amber-300 animate-slide-up">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="space-y-1 min-w-0">
          {selectedHq.nhomLon && selectedHq.loaiCoSo && (
            <span
              className={`inline-block px-2 py-0.5 rounded font-bold text-[9.5px] tracking-wide ${
                selectedHq.nhomLon === 'Cơ sở Tín ngưỡng'
                  ? 'bg-purple-100 text-purple-900 border border-purple-300'
                  : 'bg-amber-100 text-amber-950 border border-amber-300'
              }`}
            >
              {selectedHq.nhomLon} › {selectedHq.loaiCoSo}
            </span>
          )}
          <div className="inline-block px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-red-900 text-amber-300 tracking-wide shadow-xs max-w-full leading-snug">
            {getPointDisplayName(selectedHq)}
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-700 text-xs font-bold p-1 hover:bg-slate-100 rounded transition-colors cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>

      <div className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700 pb-1.5 mb-1.5 border-b border-slate-100">
        <div className="flex items-start gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
          <span className="leading-snug">{selectedHq.diaChi}</span>
        </div>
        {selectedHq.khuPhoThuocVong && (
          <div className="flex items-center gap-1.5 ml-5 text-slate-500 font-bold uppercase tracking-wider text-[9.5px]">
            <span>{selectedHq.khuPhoThuocVong}</span>
          </div>
        )}
      </div>

      {(selectedHq.canBoPhuTrach || selectedHq.lienHeText || selectedHq.soDienThoai) && (
        <div className="flex flex-col gap-1.5 text-[11px] text-slate-600 pb-2 mb-2 border-b border-slate-100">
          {selectedHq.canBoPhuTrach && (
            <div className="flex items-start gap-1.5">
              <User className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span className="leading-snug">
                <strong className="text-slate-800">{selectedHq.canBoPhuTrach}</strong>
                {selectedHq.chucVuCanBo ? ` (${selectedHq.chucVuCanBo})` : ''}
              </span>
            </div>
          )}
          {selectedHq.lienHeText && selectedHq.lienHeText !== selectedHq.soDienThoai && (
            <div className="flex items-start gap-1.5 text-[10.5px] text-slate-600 ml-5">
              <span>
                Liên hệ: <strong className="text-slate-800">{selectedHq.lienHeText}</strong>
              </span>
            </div>
          )}
          {phones.map((phone) => (
            <div key={phone} className="flex items-center justify-between gap-2 pt-0.5">
              <span className="flex items-center gap-1.5 font-bold text-slate-700 font-mono">
                <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                {formatPhoneNumber(phone)}
              </span>
              <a
                href={`tel:${phone}`}
                className="px-2.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 shadow-xs transition-all active:scale-95"
              >
                <Phone className="w-2.5 h-2.5" />
                <span>Gọi</span>
              </a>
            </div>
          ))}
        </div>
      )}

      <div className="pt-0.5 space-y-1.5">
        <button
          onClick={() => {
            window.open(getMapPointDirectionsUrl(selectedHq), '_blank', 'noopener,noreferrer');
          }}
          className="w-full min-h-[36px] py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md active:scale-98 transition-all cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5 fill-slate-950" />
          <span>{selectedHq.qrUrl ? 'CHỈ ĐƯỜNG (LINK GỐC)' : 'CHỈ ĐƯỜNG ĐẾN VỊ TRÍ'}</span>
          <ExternalLink className="w-3 h-3" />
        </button>

        {selectedHq.nhomLon && hasValidCoordinates(selectedHq) && (
          <button
            type="button"
            onClick={() => {
              window.open(
                getStreetViewUrl(selectedHq.toaDo.lat, selectedHq.toaDo.lng),
                '_blank',
                'noopener,noreferrer'
              );
            }}
            className="w-full min-h-[34px] py-1.5 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-98 transition-all cursor-pointer"
            title="Mở Google Street View 360° tại vị trí cơ sở"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>XEM PHỐ 360° (STREET VIEW)</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );
};
