/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - MODAL THÊM / SỬA / THAY THẾ VĂN BẢN (DOCUMENT FORM MODAL)
 * ==============================================================================
 * Giữ nguyên 100% logic tự động đọc PDF/Word/OCR Local (100% trình duyệt),
 * tải file ≤ 15 MB lên Supabase Storage, dán link Google Drive và bật/tắt nhãn MỚI.
 */

import React from 'react';
import { BookOpen, FolderOpen, RefreshCw, ShieldCheck, Sparkles, X, Zap } from 'lucide-react';
import { getAdminEmail } from '../../components/AdminAuthGuardModal';
import { DocumentFormState } from './utilitiesConfig';

export interface DocumentFormModalProps {
  isOpen: boolean;
  editingDocId: string | null;
  form: DocumentFormState;
  formCategoryOptions: string[];
  selectedDocFile: File | null;
  isParsingDocFile: boolean;
  parseDocProgress: { status: string; percent: number } | null;
  parseDocMethod: string | null;
  isSavingDoc: boolean;
  onChangeForm: (next: DocumentFormState) => void;
  onSelectFile: (file: File | null) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const DocumentFormModal: React.FC<DocumentFormModalProps> = ({
  isOpen,
  editingDocId,
  form,
  formCategoryOptions,
  selectedDocFile,
  isParsingDocFile,
  parseDocProgress,
  parseDocMethod,
  isSavingDoc,
  onChangeForm,
  onSelectFile,
  onSubmit,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        {/* Header modal */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-emerald-800">
            <BookOpen className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-base uppercase">
              {editingDocId ? 'SỬA / THAY THẾ VĂN BẢN' : 'THÊM VĂN BẢN MỚI'}
            </h3>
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

        {/* Badge xác thực Admin */}
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Quản trị viên đã xác thực{getAdminEmail() ? ` (${getAdminEmail()})` : ''}</span>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-left">
          {/* KHUNG UPLOAD FILE TỰ ĐỘNG ĐỌC 100% LOCAL + LƯU SUPABASE STORAGE */}
          <div className="p-3.5 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="text-xs font-extrabold text-emerald-950">
                  Tải file văn bản lên (Tự động điền thông tin — 100% Local)
                </span>
              </div>
              {selectedDocFile && (
                <button
                  type="button"
                  onClick={() => onSelectFile(null)}
                  className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                >
                  Bỏ chọn file
                </button>
              )}
            </div>

            <label className="block cursor-pointer">
              <input
                type="file"
                accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,.txt"
                disabled={isParsingDocFile}
                onChange={(e) => onSelectFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-700 file:text-white hover:file:bg-emerald-800 file:cursor-pointer"
              />
            </label>

            <p className="text-[11px] text-emerald-900/80 leading-snug">
              Hỗ trợ <strong>PDF (cả bản scan dấu đỏ)</strong>, <strong>Word (.docx)</strong>,{' '}
              <strong>Ảnh chụp</strong>. File ≤ 15 MB sẽ tự động lưu lên{' '}
              <strong>Supabase Storage</strong> để người dùng bấm Xem/Tải về mở ngay.
            </p>

            {isParsingDocFile && parseDocProgress && (
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    {parseDocProgress.status}
                  </span>
                  <span>{parseDocProgress.percent}%</span>
                </div>
                <div className="w-full h-1.5 bg-emerald-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-300"
                    style={{ width: `${parseDocProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {!isParsingDocFile && selectedDocFile && (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-emerald-200 rounded-xl px-2.5 py-1.5 text-[11px]">
                <span className="font-bold text-slate-800 truncate max-w-[260px]">
                  📄 {selectedDocFile.name} ({(selectedDocFile.size / 1024 / 1024).toFixed(2)} MB)
                </span>
                {parseDocMethod && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                    Đã đọc: {parseDocMethod}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Tiêu đề văn bản */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tiêu đề văn bản <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => onChangeForm({ ...form, title: e.target.value })}
              placeholder="Ví dụ: Kế hoạch tổ chức Ngày hội Đại đoàn kết toàn dân tộc năm 2026..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          {/* Số hiệu & Ngày ban hành */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Số hiệu văn bản</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => onChangeForm({ ...form, code: e.target.value })}
                placeholder="Ví dụ: Kế hoạch số 12/KH-MTTQ"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ngày ban hành <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.issueDate}
                onChange={(e) => onChangeForm({ ...form, issueDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>
          </div>

          {/* Cơ quan ban hành */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Cơ quan ban hành</label>
            <input
              type="text"
              value={form.agency}
              onChange={(e) => onChangeForm({ ...form, agency: e.target.value })}
              placeholder="Ban Thường trực UB.MTTQ VN Phường Bình Tiên"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          {/* Danh mục văn bản (chọn cũ hoặc nhập mới) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700">
                Danh mục phân loại <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => onChangeForm({ ...form, isCustomCategory: !form.isCustomCategory })}
                className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                {form.isCustomCategory ? '← Chọn danh mục có sẵn' : '+ Nhập danh mục mới'}
              </button>
            </div>

            {form.isCustomCategory ? (
              <input
                type="text"
                required
                value={form.customCategory}
                onChange={(e) => onChangeForm({ ...form, customCategory: e.target.value })}
                placeholder="Nhập tên danh mục mới (ví dụ: Biểu mẫu, Quy chế, Giám sát...)"
                className="w-full px-3 py-2 text-xs border border-emerald-300 bg-emerald-50/30 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                autoFocus
              />
            ) : (
              <select
                value={form.category}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    onChangeForm({ ...form, isCustomCategory: true });
                  } else {
                    onChangeForm({ ...form, category: e.target.value });
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none bg-white"
              >
                {formCategoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">+ Nhập danh mục khác...</option>
              </select>
            )}
          </div>

          {/* Đường dẫn file Drive (Tùy chọn cho file nặng > 15 MB) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Đường dẫn Google Drive (Tùy chọn — dùng cho file nặng &gt; 15 MB)
            </label>
            <div className="relative">
              <input
                type="url"
                value={form.driveUrl}
                onChange={(e) => onChangeForm({ ...form, driveUrl: e.target.value })}
                placeholder="Để trống nếu đã chọn file ở trên (tự lưu Supabase Storage), hoặc dán link Google Drive..."
                className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none font-mono"
              />
              <FolderOpen className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Nếu bạn chọn file ở khung phía trên và để trống ô này, file sẽ tự upload lên Supabase
              Storage. Nếu dán link Google Drive, hệ thống sẽ ưu tiên mở link Google Drive.
            </p>
          </div>

          {/* Tóm tắt trích yếu */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tóm tắt trích yếu nội dung <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={form.summary}
              onChange={(e) => onChangeForm({ ...form, summary: e.target.value })}
              placeholder="Tóm tắt ngắn gọn mục đích, đối tượng và nội dung cốt lõi của văn bản..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none leading-relaxed"
            />
          </div>

          {/* Công tắc Gắn nhãn nổi MỚI khi phát hành */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-gradient-to-r from-orange-400 via-rose-500 to-pink-500 text-white shadow-2xs">
                  <Zap className="w-2.5 h-2.5 fill-current" />
                  MỚI
                </span>
                <span className="text-xs font-bold text-slate-900">
                  Gắn chữ nổi MỚI khi phát hành
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                Bật để làm nổi bật văn bản mới ban hành (có thể tắt đi bất cứ lúc nào sau khi đăng).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.isNew}
              onClick={() => onChangeForm({ ...form, isNew: !form.isNew })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                form.isNew ? 'bg-rose-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                  form.isNew ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Nút thao tác */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSavingDoc}
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer flex items-center gap-1.5"
            >
              {isSavingDoc ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <span>{editingDocId ? 'LƯU THAY ĐỔI' : 'LƯU VĂN BẢN'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
