import React from 'react';
import { Personnel } from '../types';
import { isBanThuongTruc, isChuyenVien, isKeyLeader, isDeputyLeader, isPartyOfficial, isBiThuChiBo, isCanhSatKhuVuc } from '../utils/helpers';
import { Users, Award, Shield, UserCheck, Star, BadgeCheck, Landmark, ShieldAlert } from 'lucide-react';

export type QuickFilterType = 'BTT' | 'CHUYEN_VIEN' | 'TRUONG_BAN' | 'PHO_BAN' | 'CAP_UY' | 'BI_THU_CHI_BO' | 'CANH_SAT_KHU_VUC' | 'ALL';

interface StatsOverviewProps {
  personnelList: Personnel[];
  onSelectQuickFilter: (type: QuickFilterType) => void;
  currentFilterType: string;
  redSitesCount?: number;
  onSelectRedSites?: () => void;
}

export const StatsOverview: React.FC<StatsOverviewProps> = ({
  personnelList,
  onSelectQuickFilter,
  currentFilterType,
}) => {
  const total = personnelList.length;
  const bttCount = personnelList.filter(isBanThuongTruc).length;
  const chuyenVienCount = personnelList.filter(isChuyenVien).length;
  const truongBanCount = personnelList.filter(isKeyLeader).length;
  const phoBanCount = personnelList.filter(isDeputyLeader).length;
  const capUyCount = personnelList.filter(isPartyOfficial).length;
  const biThuChiBoCount = personnelList.filter(isBiThuChiBo).length;
  const cskvCount = personnelList.filter(isCanhSatKhuVuc).length;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
      
      {/* Tất cả cán bộ */}
      <div
        id="btn-filter-all"
        onClick={() => onSelectQuickFilter('ALL')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border text-xs transition-all cursor-pointer select-none ${
          currentFilterType === 'ALL'
            ? 'bg-red-800 text-white border-red-900 shadow-sm ring-1 ring-red-600'
            : 'bg-white hover:bg-red-50/50 text-slate-800 border-slate-200'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Users className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'ALL' ? 'text-amber-300' : 'text-red-700'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Tổng số</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'ALL' ? 'bg-amber-400 text-red-950' : 'bg-red-100 text-red-800'
        }`}>
          {total}
        </span>
      </div>

      {/* Ban Thường trực */}
      <div
        id="btn-filter-btt"
        onClick={() => onSelectQuickFilter('BTT')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'BTT'
            ? 'bg-amber-700 text-white border-amber-800 shadow-sm ring-1 ring-amber-500'
            : 'bg-amber-50/80 hover:bg-amber-100/80 text-amber-950 border-amber-200 border-l-3 border-l-amber-600'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Star className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'BTT' ? 'text-amber-200 fill-amber-200' : 'text-amber-600 fill-amber-500'}`} />
          <span className={`font-extrabold tracking-tight truncate text-[11px] uppercase ${currentFilterType === 'BTT' ? 'text-white' : 'text-amber-900'}`}>Thường trực</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'BTT' ? 'bg-white text-amber-900' : 'bg-amber-500 text-white'
        }`}>
          {bttCount}
        </span>
      </div>

      {/* Chuyên viên */}
      <div
        id="btn-filter-chuyen-vien"
        onClick={() => onSelectQuickFilter('CHUYEN_VIEN')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'CHUYEN_VIEN'
            ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm ring-1 ring-indigo-500'
            : 'bg-white hover:bg-indigo-50/70 text-slate-800 border-indigo-200 border-l-3 border-l-indigo-600'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <BadgeCheck className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'CHUYEN_VIEN' ? 'text-indigo-200' : 'text-indigo-600'}`} />
          <span className={`font-bold tracking-tight truncate text-[11px] uppercase ${currentFilterType === 'CHUYEN_VIEN' ? 'text-white' : 'text-indigo-950'}`}>Chuyên viên</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'CHUYEN_VIEN' ? 'bg-white text-indigo-900' : 'bg-indigo-50 text-indigo-700 font-bold border border-indigo-200/60'
        }`}>
          {chuyenVienCount}
        </span>
      </div>

      {/* Trưởng ban 18 KP */}
      <div
        id="btn-filter-truong-ban"
        onClick={() => onSelectQuickFilter('TRUONG_BAN')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'TRUONG_BAN'
            ? 'bg-red-800 text-white border-red-900 shadow-sm ring-1 ring-red-600'
            : 'bg-white hover:bg-amber-50/60 text-slate-800 border-slate-200 border-l-3 border-l-amber-500'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Award className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'TRUONG_BAN' ? 'text-amber-300' : 'text-amber-600'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Trưởng ban KP</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'TRUONG_BAN' ? 'bg-amber-400 text-red-950' : 'bg-amber-100 text-amber-900'
        }`}>
          {truongBanCount}
        </span>
      </div>

      {/* Phó Trưởng ban 18 KP */}
      <div
        id="btn-filter-pho-ban"
        onClick={() => onSelectQuickFilter('PHO_BAN')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'PHO_BAN'
            ? 'bg-red-800 text-white border-red-900 shadow-sm ring-1 ring-red-600'
            : 'bg-white hover:bg-red-50/50 text-slate-800 border-slate-200 border-l-3 border-l-red-700'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <UserCheck className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'PHO_BAN' ? 'text-amber-300' : 'text-red-700'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Phó ban KP</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'PHO_BAN' ? 'bg-amber-400 text-red-950' : 'bg-red-100 text-red-900'
        }`}>
          {phoBanCount}
        </span>
      </div>

      {/* Đại diện Cấp ủy Chi bộ */}
      <div
        id="btn-filter-cap-uy"
        onClick={() => onSelectQuickFilter('CAP_UY')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'CAP_UY'
            ? 'bg-red-800 text-white border-red-900 shadow-sm ring-1 ring-red-600'
            : 'bg-white hover:bg-red-50/60 text-slate-800 border-slate-200 border-l-3 border-l-red-600'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Shield className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'CAP_UY' ? 'text-amber-300' : 'text-red-600'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Đại diện Cấp ủy</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'CAP_UY' ? 'bg-amber-400 text-red-950' : 'bg-red-100 text-red-800'
        }`}>
          {capUyCount}
        </span>
      </div>

      {/* Bí thư Chi bộ */}
      <div
        id="btn-filter-bi-thu-chi-bo"
        onClick={() => onSelectQuickFilter('BI_THU_CHI_BO')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'BI_THU_CHI_BO'
            ? 'bg-red-800 text-white border-red-900 shadow-sm ring-1 ring-red-600'
            : 'bg-white hover:bg-rose-50/60 text-slate-800 border-slate-200 border-l-3 border-l-rose-700'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <Landmark className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'BI_THU_CHI_BO' ? 'text-amber-300' : 'text-rose-700'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Bí thư Chi bộ</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'BI_THU_CHI_BO' ? 'bg-amber-400 text-red-950' : 'bg-rose-100 text-rose-900'
        }`}>
          {biThuChiBoCount}
        </span>
      </div>

      {/* Cảnh sát khu vực */}
      <div
        id="btn-filter-cskv"
        onClick={() => onSelectQuickFilter('CANH_SAT_KHU_VUC')}
        className={`flex items-center justify-between px-2.5 py-1.5 rounded-md border transition-all cursor-pointer select-none ${
          currentFilterType === 'CANH_SAT_KHU_VUC'
            ? 'bg-emerald-800 text-white border-emerald-900 shadow-sm ring-1 ring-emerald-600'
            : 'bg-white hover:bg-emerald-50/60 text-slate-800 border-slate-200 border-l-3 border-l-emerald-700'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <ShieldAlert className={`w-3.5 h-3.5 shrink-0 ${currentFilterType === 'CANH_SAT_KHU_VUC' ? 'text-amber-300' : 'text-emerald-700'}`} />
          <span className="font-bold tracking-tight truncate text-[11px] uppercase">Cảnh sát KV</span>
        </div>
        <span className={`text-xs font-black px-1.5 py-0.5 rounded ml-1 shrink-0 ${
          currentFilterType === 'CANH_SAT_KHU_VUC' ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-100 text-emerald-900'
        }`}>
          {cskvCount}
        </span>
      </div>

    </div>
  );
};

