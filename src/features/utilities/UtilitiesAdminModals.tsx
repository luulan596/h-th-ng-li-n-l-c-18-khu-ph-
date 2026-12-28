/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - MODAL QUẢN TRỊ BẬT/KHÓA & THÔNG BÁO BẢO TRÌ
 * ==============================================================================
 * Giữ nguyên 100% cơ chế khóa/bảo trì các tiện ích và giao diện bản gốc.
 */

import React from 'react';
import {
  CalendarDays,
  FileText,
  Lock,
  MessageSquareQuote,
  ShieldCheck,
  Sliders,
  X,
} from 'lucide-react';
import { getAdminEmail } from '../../components/AdminAuthGuardModal';
import { LockedNoticeInfo, UtilitiesLockConfig } from './utilitiesConfig';

export interface UtilitiesLockControlModalProps {
  isOpen: boolean;
  lockConfig: UtilitiesLockConfig;
  onToggleUtility: (key: keyof UtilitiesLockConfig) => void;
  onSetAllUtilities: (enable: boolean) => void;
  onClose: () => void;
}

export const UtilitiesLockControlModal: React.FC<UtilitiesLockControlModalProps> = ({
  isOpen,
  lockConfig,
  onToggleUtility,
  onSetAllUtilities,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-red-800">
            <Sliders className="w-5 h-5 text-red-700" />
            <h3 className="font-bold text-base uppercase">QUẢN TRỊ BẬT / KHÓA TIỆN ÍCH</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-semibold">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Quản trị viên đã xác thực{getAdminEmail() ? ` (${getAdminEmail()})` : ''}</span>
          </div>
          <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold">
            Trực tuyến
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Gạt công tắc bên dưới để Bật hoặc Khóa (tạm đóng để bảo trì) các chức năng tiện ích. Trạng
          thái được lưu bền vững trên thiết bị và áp dụng tức thì.
        </p>

        <div className="space-y-3 pt-1">
          {/* 1. Lịch công tác */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-3 min-w-0 pr-3">
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">Lịch công tác</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Lịch họp, nhắc việc, xuất file lịch .ics &amp; Google Calendar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  lockConfig.lichCongTac
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {lockConfig.lichCongTac ? 'BẬT' : 'TẮT'}
              </span>
              <button
                id="toggle-lich-cong-tac"
                type="button"
                role="switch"
                aria-checked={lockConfig.lichCongTac}
                onClick={() => onToggleUtility('lichCongTac')}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  lockConfig.lichCongTac ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    lockConfig.lichCongTac ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 2. Văn bản / Hướng dẫn */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-3 min-w-0 pr-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">Văn bản / Hướng dẫn</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Hệ thống văn bản số, tài liệu chỉ đạo và kho lưu trữ Google Drive
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  lockConfig.vanBan
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {lockConfig.vanBan ? 'BẬT' : 'TẮT'}
              </span>
              <button
                id="toggle-van-ban"
                type="button"
                role="switch"
                aria-checked={lockConfig.vanBan}
                onClick={() => onToggleUtility('vanBan')}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  lockConfig.vanBan ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    lockConfig.vanBan ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 3. Tiếp nhận ý kiến Nhân dân */}
          <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition-colors">
            <div className="flex items-start gap-3 min-w-0 pr-3">
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                <MessageSquareQuote className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  Tiếp nhận ý kiến Nhân dân
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kênh trực tuyến tiếp nhận tâm tư, nguyện vọng của Nhân dân
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  lockConfig.yKien
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-rose-100 text-rose-800 border border-rose-300'
                }`}
              >
                {lockConfig.yKien ? 'BẬT' : 'TẮT'}
              </span>
              <button
                id="toggle-y-kien"
                type="button"
                role="switch"
                aria-checked={lockConfig.yKien}
                onClick={() => onToggleUtility('yKien')}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  lockConfig.yKien ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    lockConfig.yKien ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSetAllUtilities(true)}
              className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 cursor-pointer active:scale-95 transition-all"
            >
              ✓ Bật tất cả
            </button>
            <button
              type="button"
              onClick={() => onSetAllUtilities(false)}
              className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold border border-rose-200 cursor-pointer active:scale-95 transition-all"
            >
              🔒 Khóa tất cả
            </button>
          </div>

          <span className="text-[11px] text-slate-500 italic">
            * Thẻ Thống kê &amp; Bình dân học vụ số luôn mở
          </span>
        </div>

        <div className="pt-3 flex items-center justify-end border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs active:scale-95 transition-all"
          >
            Hoàn tất &amp; Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

export interface LockedNoticeModalProps {
  notice: LockedNoticeInfo | null;
  onClose: () => void;
  onOpenAdminUnlock: () => void;
}

export const LockedNoticeModal: React.FC<LockedNoticeModalProps> = ({
  notice,
  onClose,
  onOpenAdminUnlock,
}) => {
  if (!notice) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-amber-200 text-center space-y-3.5 animate-in zoom-in-95">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 mx-auto flex items-center justify-center border border-amber-200 shadow-xs">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider mb-1.5 border border-amber-200">
            🔒 Tạm đóng bảo trì
          </span>
          <h4 className="text-sm sm:text-base font-black text-slate-900 uppercase">
            {notice.title}
          </h4>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">
            {notice.desc || 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.'}
          </p>
        </div>
        <div className="pt-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs active:scale-95"
          >
            Đã hiểu
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdminUnlock();
            }}
            className="text-[11px] text-slate-500 hover:text-red-700 underline font-medium cursor-pointer py-1"
          >
            Quản trị viên? Nhấn để mở khóa
          </button>
        </div>
      </div>
    </div>
  );
};
