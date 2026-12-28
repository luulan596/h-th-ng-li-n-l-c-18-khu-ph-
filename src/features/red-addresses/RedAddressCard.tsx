/**
 * ==============================================================================
 * MODULE ĐỊA CHỈ ĐỎ - THẺ HIỂN THỊ 1 ĐỊA CHỈ ĐỎ (RED ADDRESS CARD)
 * ==============================================================================
 * Giữ nguyên 100% class CSS, icon và 3 nút (Chi Tiết, Chỉ Đường, Hình Ảnh Di Tích).
 */

import React from 'react';
import { Landmark, MapPin, Navigation, Image as ImageIcon } from 'lucide-react';
import { RedSite } from '../../types';
import { getGoogleMapsDirLink } from '../../utils/helpers';
import { formatImageUrl, handleImageError } from './redAddressHelpers';

export interface RedAddressCardProps {
  site: RedSite;
  onOpenDetail: (site: RedSite, tab: 'OVERVIEW' | 'GALLERY') => void;
}

export const RedAddressCard: React.FC<RedAddressCardProps> = ({ site, onOpenDetail }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group">
      {/* Image Top: Click opens detail */}
      <div
        className="relative h-44 overflow-hidden bg-slate-900 cursor-pointer"
        onClick={() => onOpenDetail(site, 'OVERVIEW')}
      >
        <img
          src={formatImageUrl(site.image || site.imageUrl, site.name)}
          alt={site.name}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          onError={(e) => handleImageError(e, site.name || site.image || site.imageUrl)}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          referrerPolicy="no-referrer"
        />
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="bg-red-900/90 text-amber-300 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-lg border border-amber-400/30 shadow-xs">
            {site.category}
          </span>
          {site.isFeatured && (
            <span className="bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-lg shadow-xs">
              Nổi bật
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 space-y-2">
        <h4
          onClick={() => onOpenDetail(site, 'OVERVIEW')}
          className="text-sm sm:text-base font-bold text-slate-900 hover:text-red-800 transition-colors truncate whitespace-nowrap cursor-pointer uppercase leading-snug"
          title={site.name}
        >
          {site.name}
        </h4>
        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium min-w-0">
          <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
          <span className="truncate whitespace-nowrap" title={site.address}>
            {site.address}
          </span>
        </div>
        <p className="text-xs text-slate-500 line-clamp-3 leading-relaxed">{site.summary}</p>
      </div>

      {/* Card Action Buttons Bar */}
      <div className="p-3 bg-slate-50 border-t border-slate-100 space-y-2">
        {/* Hàng trên: 2 nút song song, mỗi nút 50% */}
        <div className="grid grid-cols-2 gap-2">
          {/* Nút 1 (Đỏ đô): CHI TIẾT */}
          <button
            onClick={() => onOpenDetail(site, 'OVERVIEW')}
            className="min-h-[38px] py-2 px-2 bg-red-800 hover:bg-red-900 text-white rounded-xl text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <Landmark className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Chi Tiết</span>
          </button>

          {/* Nút 2 (Vàng cam): CHỈ ĐƯỜNG */}
          <a
            href={getGoogleMapsDirLink(site.address)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[38px] py-2 px-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 transition-all cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 fill-slate-950 shrink-0" />
            <span>Chỉ Đường</span>
          </a>
        </div>

        {/* Hàng dưới: HÌNH ẢNH DI TÍCH */}
        <button
          onClick={() => onOpenDetail(site, 'GALLERY')}
          className="w-full min-h-[36px] py-1.5 px-3 bg-slate-800 hover:bg-slate-900 text-slate-100 hover:text-amber-300 rounded-xl text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer border border-slate-700/50 shadow-2xs"
        >
          <ImageIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Hình Ảnh Di Tích</span>
        </button>
      </div>
    </div>
  );
};
