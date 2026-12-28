/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - THANH TIÊU ĐỀ, 6 NÚT PHÂN LOẠI & BỘ CHỌN NHANH (FILTER HEADER)
 * ==============================================================================
 * Giữ nguyên 100% số lượng hiển thị, tên 6 nhóm chính, 7 phân loại con Tôn giáo
 * (tách riêng Tịnh thất), 2 phân loại con Tín ngưỡng và toàn bộ class CSS.
 */

import React from 'react';
import { MapPin, Landmark, ChevronDown, Info } from 'lucide-react';
import { MapPoint } from './mapConstants';
import { getPointDisplayName } from './mapHelpers';

export interface SubTypeCount {
  type: string;
  count: number;
}

export interface MapFilterHeaderProps {
  selectedCategory: string;
  selectedSubType: string;
  selectedHqId?: string | null;
  totalMappedCount: number;
  govList: MapPoint[];
  kpList: MapPoint[];
  redSiteHqs: MapPoint[];
  beliefPoints: MapPoint[];
  religiousPoints: MapPoint[];
  activeBeliefList: MapPoint[];
  activeReligiousList: MapPoint[];
  beliefSubTypes: SubTypeCount[];
  religiousSubTypes: SubTypeCount[];
  mappedReligiousCount: number;
  onSelectCategory: (category: string) => void;
  onSelectSubType: (subType: string) => void;
  onDropdownSelect: (list: MapPoint[], value: string, shouldFitBoundsOnAll: boolean) => void;
}

export const MapFilterHeader: React.FC<MapFilterHeaderProps> = ({
  selectedCategory,
  selectedSubType,
  selectedHqId,
  totalMappedCount,
  govList,
  kpList,
  redSiteHqs,
  beliefPoints,
  religiousPoints,
  activeBeliefList,
  activeReligiousList,
  beliefSubTypes,
  religiousSubTypes,
  mappedReligiousCount,
  onSelectCategory,
  onSelectSubType,
  onDropdownSelect,
}) => {
  return (
    <>
      {/* Original Header */}
      <div className="bg-red-900 px-3 py-2.5 text-white flex flex-col gap-2 border-b-2 border-amber-500 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300">
              BẢN ĐỒ TRỤ SỞ, ĐỊA CHỈ ĐỎ &amp; TÔN GIÁO - TÍN NGƯỠNG
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 w-full">
          <button
            onClick={() => onSelectCategory('ALL')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            Tất cả ({totalMappedCount})
          </button>
          <button
            onClick={() => onSelectCategory('GOVERNMENT')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'GOVERNMENT'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <span>🏛️</span>
            <span>Cơ quan ({govList.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                selectedCategory === 'GOVERNMENT' ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            onClick={() => onSelectCategory('KHU_PHO')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'KHU_PHO'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <span>📍</span>
            <span>Khu phố ({kpList.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                selectedCategory === 'KHU_PHO' ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            onClick={() => onSelectCategory('RED_SITES')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'RED_SITES'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Địa chỉ đỏ ({redSiteHqs.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                selectedCategory === 'RED_SITES' ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            onClick={() => onSelectCategory('BELIEF')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'BELIEF'
                ? 'bg-purple-300 text-purple-950 shadow-sm'
                : 'bg-purple-950/80 hover:bg-purple-900 text-purple-100 border border-purple-700/80'
            }`}
          >
            <span>⛩️</span>
            <span>Tín ngưỡng ({beliefPoints.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                selectedCategory === 'BELIEF' ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            onClick={() => onSelectCategory('RELIGIOUS')}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'RELIGIOUS'
                ? 'bg-amber-300 text-amber-950 shadow-sm'
                : 'bg-amber-950/80 hover:bg-amber-900 text-amber-100 border border-amber-700/80'
            }`}
          >
            <span>☸️</span>
            <span>Tôn giáo ({religiousPoints.length})</span>
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                selectedCategory === 'RELIGIOUS' ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Dropdown Selectors */}
      {selectedCategory === 'GOVERNMENT' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => onDropdownSelect(govList, e.target.value, true)}
              value={selectedHqId || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {govList.length} Cơ quan Phường</option>
              {govList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  {getPointDisplayName(hq)}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'KHU_PHO' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => onDropdownSelect(kpList, e.target.value, true)}
              value={selectedHqId || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {kpList.length} Khu phố</option>
              {kpList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  {hq.tenTruSo}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'RED_SITES' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => onDropdownSelect(redSiteHqs, e.target.value, true)}
              value={selectedHqId || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {redSiteHqs.length} Địa chỉ đỏ</option>
              {redSiteHqs.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  {hq.tenTruSo.replace('🚩 ', '')}
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'BELIEF' && (
        <div className="bg-purple-950/95 px-3 py-2.5 border-b border-purple-400/30 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => onSelectSubType('ALL')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                selectedSubType === 'ALL'
                  ? 'bg-amber-400 text-purple-950'
                  : 'bg-purple-900/80 text-purple-100 hover:bg-purple-800 border border-purple-700'
              }`}
            >
              Tất cả ({beliefPoints.length})
            </button>
            {beliefSubTypes.map(({ type, count }) => (
              <button
                key={type}
                onClick={() => onSelectSubType(type)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  selectedSubType === type
                    ? 'bg-amber-400 text-purple-950'
                    : 'bg-purple-900/80 text-purple-100 hover:bg-purple-800 border border-purple-700'
                }`}
              >
                {type} ({count})
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              onChange={(e) => onDropdownSelect(activeBeliefList, e.target.value, true)}
              value={selectedHqId || 'all'}
              className="w-full bg-purple-900 border border-purple-400/40 text-purple-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-400 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {activeBeliefList.length} Cơ sở Tín ngưỡng</option>
              {activeBeliefList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  {hq.tenTruSo} — {hq.diaChi} ({hq.khuPhoThuocVong})
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'RELIGIOUS' && (
        <div className="bg-amber-950/95 px-3 py-2.5 border-b border-amber-400/30 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => onSelectSubType('ALL')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                selectedSubType === 'ALL'
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-amber-900/80 text-amber-100 hover:bg-amber-800 border border-amber-700'
              }`}
            >
              Tất cả ({religiousPoints.length})
            </button>
            {religiousSubTypes.map(({ type, count }) => (
              <button
                key={type}
                onClick={() => onSelectSubType(type)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  selectedSubType === type
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-amber-900/80 text-amber-100 hover:bg-amber-800 border border-amber-700'
                }`}
              >
                {type} ({count})
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              onChange={(e) => onDropdownSelect(activeReligiousList, e.target.value, false)}
              value={selectedHqId || 'all'}
              className="w-full bg-amber-900 border border-amber-400/40 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-400 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">
                Chọn nhanh trong {activeReligiousList.length} Cơ sở Tôn giáo...
              </option>
              {activeReligiousList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  [{hq.loaiCoSo}] {hq.tenTruSo} — {hq.diaChi} ({hq.khuPhoThuocVong})
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
          {mappedReligiousCount < religiousPoints.length && (
            <div className="flex items-start gap-1.5 text-[11px] text-amber-200/95 bg-amber-900/60 border border-amber-600/40 rounded-lg px-2.5 py-1.5">
              <Info className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              <span>
                18 Cơ sở Tôn giáo đang chờ bổ sung link tọa độ QR (chưa cắm ghim tạm để tránh lệch
                hẻm). Bạn vẫn có thể chọn ở danh sách trên hoặc bảng bên dưới để xem Người chủ quản,
                gọi điện &amp; chỉ đường theo địa chỉ.
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
};
