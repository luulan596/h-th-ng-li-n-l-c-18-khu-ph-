/**
 * ==============================================================================
 * MODULE HỘP THƯ GÓP Ý - MODAL CẤU HÌNH ĐƯỜNG DẪN MÃ QR (CONFIG MODAL)
 * ==============================================================================
 * Giữ nguyên 100% class CSS, icon và hành vi của bản gốc.
 */

import React from 'react';
import { Settings2, X } from 'lucide-react';

export interface MailboxConfigModalProps {
  isOpen: boolean;
  feedbackUrl: string;
  onChangeUrl: (nextUrl: string) => void;
  onResetDefault: () => void;
  onSave: () => void;
  onClose: () => void;
}

export const MailboxConfigModal: React.FC<MailboxConfigModalProps> = ({
  isOpen,
  feedbackUrl,
  onChangeUrl,
  onResetDefault,
  onSave,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-slide-up p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <Settings2 className="w-4 h-4 text-red-700" />
            <span>Cấu Hình Đường Dẫn Mã QR</span>
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          <label className="font-semibold text-slate-700 block">
            Link liên kết khi quét mã QR:
          </label>
          <input
            type="url"
            value={feedbackUrl}
            onChange={(e) => onChangeUrl(e.target.value)}
            placeholder="https://... hoặc link Google Form"
            className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
          />
          <p className="text-[11px] text-slate-500">
            Mặc định là địa chỉ trang web này. Bạn có thể thay bằng link Google Form khảo sát của
            Phường Bình Tiên.
          </p>
        </div>

        <div className="flex items-center justify-between pt-2">
          <button onClick={onResetDefault} className="text-xs text-slate-500 hover:text-red-700">
            Đặt lại mặc định
          </button>

          <button
            onClick={onSave}
            className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-bold"
          >
            Lưu cấu hình
          </button>
        </div>
      </div>
    </div>
  );
};
