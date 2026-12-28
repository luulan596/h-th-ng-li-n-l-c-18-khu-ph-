/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - LƯỚI ICON 4 CỘT NGĂN NẮP & THANH ĐIỀU HƯỚNG (MENU GRID)
 * ==============================================================================
 * Thiết kế theo phong cách Super-App / Sổ tay điện tử:
 * - Nền trắng tinh gọn, chia nhóm tiêu đề rõ ràng.
 * - Mỗi tiện ích là 1 ô vuông bo góc màu nổi bật + icon trắng + tên ngắn căn giữa.
 * - Giữ nguyên 100% cơ chế khóa/bảo trì (mờ + ổ khóa nhỏ), 6 tiện ích hiện có
 *   và thanh điều hướng quay lại danh mục.
 */

import React from 'react';
import {
  BarChart3,
  CalendarDays,
  FileText,
  GraduationCap,
  HeartHandshake,
  Lock,
  MessageSquareQuote,
} from 'lucide-react';
import {
  BINH_DAN_HOC_VU_SO_URL,
  UtilitiesLockConfig,
  UtilityTabKey,
} from './utilitiesConfig';

export interface UtilitiesMenuGridProps {
  lockConfig: UtilitiesLockConfig;
  shakingCard: string | null;
  meetingsCount: number;
  documentsCount: number;
  onCardClick: (cardKey: UtilityTabKey) => void;
}

interface IconTileProps {
  id: string;
  label: string;
  bgClass: string;
  icon: React.ReactNode;
  badgeText?: string;
  isLocked?: boolean;
  isShaking?: boolean;
  href?: string;
  onClick?: () => void;
}

const UtilityIconTile: React.FC<IconTileProps> = ({
  id,
  label,
  bgClass,
  icon,
  badgeText,
  isLocked = false,
  isShaking = false,
  href,
  onClick,
}) => {
  const inner = (
    <div
      className={`flex flex-col items-center gap-2 select-none group ${
        isLocked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
      } ${isShaking ? 'animate-lac-lu' : ''}`}
    >
      <div
        className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-white shadow-sm transition-all duration-200 ${
          isLocked
            ? 'bg-slate-400'
            : `${bgClass} group-hover:scale-105 group-hover:shadow-md active:scale-95`
        }`}
      >
        {icon}

        {isLocked ? (
          <span
            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-100 border border-amber-400 text-amber-800 flex items-center justify-center shadow-xs"
            title="Chức năng đang tạm đóng để bảo trì"
          >
            <Lock className="w-3 h-3" />
          </span>
        ) : badgeText ? (
          <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.5 min-w-[20px] rounded-full bg-white text-slate-900 border border-slate-200 text-[10px] font-black leading-none text-center shadow-xs">
            {badgeText}
          </span>
        ) : null}
      </div>

      <span className="text-[11.5px] sm:text-xs font-semibold text-slate-800 text-center leading-tight line-clamp-2 max-w-[92px] group-hover:text-red-800 transition-colors">
        {label}
      </span>
    </div>
  );

  if (href) {
    return (
      <a
        id={id}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="flex justify-center"
      >
        {inner}
      </a>
    );
  }

  return (
    <button
      id={id}
      type="button"
      onClick={onClick}
      className="flex justify-center bg-transparent border-0 p-0 focus:outline-none"
    >
      {inner}
    </button>
  );
};

export const UtilitiesMenuGrid: React.FC<UtilitiesMenuGridProps> = ({
  lockConfig,
  shakingCard,
  meetingsCount,
  documentsCount,
  onCardClick,
}) => {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden animate-in fade-in duration-200">
      {/* Thanh tiêu đề đỏ Mặt trận gọn đẹp giống ứng dụng di động */}
      <div className="bg-gradient-to-r from-[#8b0a0a] via-[#a31212] to-[#b91c1c] px-4 py-3.5 text-center text-white border-b-2 border-amber-400/80">
        <h2 className="text-base sm:text-lg font-extrabold tracking-wide">Tiện ích</h2>
      </div>

      {/* Các nhóm tiện ích dạng lưới Icon 4 cột */}
      <div className="p-4 sm:p-6 space-y-6">
        {/* NHÓM 1: HỌC TẬP SỐ */}
        <section className="space-y-3">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">Học tập số</h3>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-y-4 gap-x-2">
            <UtilityIconTile
              id="card-binh-dan-hoc-vu-so"
              label="Bình dân học vụ số"
              bgClass="bg-gradient-to-br from-blue-500 to-blue-700"
              icon={<GraduationCap className="w-7 h-7" />}
              badgeText="2026"
              href={BINH_DAN_HOC_VU_SO_URL}
            />
          </div>
        </section>

        {/* NHÓM 2: ĐIỀU HÀNH & NGHIỆP VỤ MẶT TRẬN */}
        <section className="space-y-3">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            Điều hành &amp; Nghiệp vụ Mặt trận
          </h3>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-y-4 gap-x-2">
            <UtilityIconTile
              id="card-thong-ke"
              label="Thống kê"
              bgClass="bg-gradient-to-br from-red-600 to-red-800"
              icon={<BarChart3 className="w-7 h-7" />}
              isShaking={shakingCard === 'THONG_KE'}
              onClick={() => onCardClick('THONG_KE')}
            />

            <UtilityIconTile
              id="card-lich-cong-tac"
              label="Lịch công tác"
              bgClass="bg-gradient-to-br from-sky-500 to-blue-700"
              icon={<CalendarDays className="w-7 h-7" />}
              badgeText={meetingsCount > 0 ? String(meetingsCount) : undefined}
              isLocked={!lockConfig.lichCongTac}
              isShaking={shakingCard === 'LICH_CONG_TAC'}
              onClick={() => onCardClick('LICH_CONG_TAC')}
            />

            <UtilityIconTile
              id="card-van-ban"
              label="Văn bản, hướng dẫn"
              bgClass="bg-gradient-to-br from-emerald-500 to-emerald-700"
              icon={<FileText className="w-7 h-7" />}
              badgeText={documentsCount > 0 ? String(documentsCount) : undefined}
              isLocked={!lockConfig.vanBan}
              isShaking={shakingCard === 'VAN_BAN'}
              onClick={() => onCardClick('VAN_BAN')}
            />
          </div>
        </section>

        {/* NHÓM 3: KẾT NỐI NHÂN DÂN & AN SINH */}
        <section className="space-y-3">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            Kết nối Nhân dân &amp; An sinh
          </h3>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-y-4 gap-x-2">
            <UtilityIconTile
              id="card-y-kien"
              label="Tiếp nhận ý kiến"
              bgClass="bg-gradient-to-br from-amber-500 to-amber-600"
              icon={<MessageSquareQuote className="w-7 h-7" />}
              isLocked={!lockConfig.yKien}
              isShaking={shakingCard === 'Y_KIEN'}
              onClick={() => onCardClick('Y_KIEN')}
            />

            <UtilityIconTile
              id="card-ho-tro-kho-khan"
              label="Hỗ trợ khó khăn"
              bgClass="bg-gradient-to-br from-rose-500 to-red-700"
              icon={<HeartHandshake className="w-7 h-7" />}
              isShaking={shakingCard === 'HO_TRO_KHO_KHAN'}
              onClick={() => onCardClick('HO_TRO_KHO_KHAN')}
            />
          </div>
        </section>
      </div>
    </div>
  );
};

export interface UtilitiesBreadcrumbProps {
  activeUtilityTab: UtilityTabKey;
  onBackToMenu: () => void;
}

export const UtilitiesBreadcrumb: React.FC<UtilitiesBreadcrumbProps> = ({
  activeUtilityTab,
  onBackToMenu,
}) => {
  return (
    <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
      <div className="flex items-center gap-2.5">
        <button
          id="btn-back-to-utilities-menu"
          onClick={onBackToMenu}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black transition-all active:scale-95 shadow-2xs hover:shadow-xs cursor-pointer select-none"
        >
          <span className="text-base font-black leading-none text-slate-900">←</span>
          <span>Quay lại danh mục</span>
        </button>

        <div className="h-4 w-px bg-slate-200 hidden sm:block" />

        <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-slate-900">
          {activeUtilityTab === 'THONG_KE' && (
            <>
              <span className="w-7 h-7 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </span>
              <span>Thống kê số liệu 18 Khu phố</span>
            </>
          )}
          {activeUtilityTab === 'LICH_CONG_TAC' && (
            <>
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span>Lịch họp &amp; Công tác Mặt trận</span>
            </>
          )}
          {activeUtilityTab === 'VAN_BAN' && (
            <>
              <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </span>
              <span>Thư viện Văn bản / Hướng dẫn</span>
            </>
          )}
          {activeUtilityTab === 'Y_KIEN' && (
            <>
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <MessageSquareQuote className="w-4 h-4" />
              </span>
              <span>Tiếp nhận ý kiến Nhân dân</span>
            </>
          )}
          {activeUtilityTab === 'HO_TRO_KHO_KHAN' && (
            <>
              <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <HeartHandshake className="w-4 h-4" />
              </span>
              <span>Đề xuất hỗ trợ khó khăn đột xuất</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
