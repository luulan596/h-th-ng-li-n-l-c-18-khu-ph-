/**
 * ==============================================================================
 * MODULE HỘP THƯ GÓP Ý - MODAL FORM GỬI Ý KIẾN (SUBMISSION MODAL)
 * ==============================================================================
 * Giữ nguyên 100% trường nhập liệu, class CSS, icon và nút bấm của bản gốc.
 */

import React from 'react';
import { MessageSquarePlus, X, CheckCircle2, Send } from 'lucide-react';
import { MAILBOX_CATEGORIES, MailboxFormData } from './feedbackData';

export interface MailboxSubmissionModalProps {
  isOpen: boolean;
  submitSuccess: boolean;
  formData: MailboxFormData;
  onChangeFormData: (next: MailboxFormData) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const MailboxSubmissionModal: React.FC<MailboxSubmissionModalProps> = ({
  isOpen,
  submitSuccess,
  formData,
  onChangeFormData,
  onSubmit,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-slide-up flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-[#880808] to-[#ab1717] p-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
              <MessageSquarePlus className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold">
                Gửi Ý Kiến Góp Ý – Phường Bình Tiên
              </h3>
              <p className="text-[11px] text-amber-200">
                Ý kiến của bạn sẽ được chuyển trực tiếp đến Mặt trận và chính quyền
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        {submitSuccess ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h4 className="text-lg font-bold text-slate-900">Gửi Ý Kiến Thành Công!</h4>
            <p className="text-xs text-slate-600 max-w-xs mx-auto">
              Cảm ơn sự đóng góp quý báu của bạn. Ban Công tác Mặt trận sẽ tiếp nhận và phối hợp xử
              lý theo đúng quy định.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs flex-1">
            {/* Khu phố & Lĩnh vực */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Khu phố liên quan <span className="text-red-600">*</span>
                </label>
                <select
                  value={formData.khuPho}
                  onChange={(e) => onChangeFormData({ ...formData, khuPho: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-red-500 focus:bg-white text-slate-900"
                >
                  <option value="Toàn Phường Bình Tiên">Toàn Phường Bình Tiên</option>
                  {Array.from({ length: 18 }, (_, i) => `Khu phố ${i + 1}`).map((kp) => (
                    <option key={kp} value={kp}>
                      {kp}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Lĩnh vực phản ánh <span className="text-red-600">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => onChangeFormData({ ...formData, category: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-red-500 focus:bg-white text-slate-900"
                >
                  {MAILBOX_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tiêu đề */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Tiêu đề ý kiến / Phản ánh <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => onChangeFormData({ ...formData, title: e.target.value })}
                placeholder="VD: Đề xuất gắn thêm đèn chiếu sáng tại hẻm..."
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-red-500 focus:bg-white text-slate-900 font-medium"
              />
            </div>

            {/* Chi tiết nội dung */}
            <div>
              <label className="font-bold text-slate-700 block mb-1">
                Nội dung chi tiết <span className="text-red-600">*</span>
              </label>
              <textarea
                required
                rows={4}
                value={formData.content}
                onChange={(e) => onChangeFormData({ ...formData, content: e.target.value })}
                placeholder="Mô tả cụ thể địa điểm, thời gian, sự việc hoặc giải pháp đề xuất..."
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-red-500 focus:bg-white text-slate-900"
              />
            </div>

            {/* Thông tin người gửi & Tùy chọn ẩn danh */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Thông tin liên hệ</span>
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 font-semibold text-[11px]">
                  <input
                    type="checkbox"
                    checked={formData.isAnonymous}
                    onChange={(e) =>
                      onChangeFormData({ ...formData, isAnonymous: e.target.checked })
                    }
                    className="rounded text-red-700 focus:ring-red-500"
                  />
                  <span>Gửi ẩn danh</span>
                </label>
              </div>

              {!formData.isAnonymous && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => onChangeFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Họ và tên của bạn"
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => onChangeFormData({ ...formData, phone: e.target.value })}
                    placeholder="Số điện thoại (để nhận phản hồi)"
                    className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              )}
              <p className="text-[10px] text-slate-500 italic">
                * Thông tin cá nhân được bảo mật tuyệt đối theo quy chế dân chủ cơ sở.
              </p>
            </div>

            {/* Submit button */}
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
              >
                Hủy bỏ
              </button>

              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-red-700 to-red-800 hover:from-red-800 hover:to-red-900 text-white font-bold rounded-lg shadow-sm flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi Ý Kiến Ngay</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
