/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - CÁC MODAL QUẢN LÝ DANH MỤC VĂN BẢN (ADMIN ONLY)
 * ==============================================================================
 * 1. MoveDocumentModal: Di chuyển 1 văn bản sang danh mục có sẵn hoặc tạo mới & chuyển vào ngay.
 * 2. CreateCategoryModal: Tạo 1 hộp thư mục danh mục mới trên kệ thư viện.
 * 3. RenameCategoryModal: Đổi tên 1 thư mục (cập nhật đồng loạt trên Supabase).
 * - Khóa chặt 2 lớp bằng `checkIsAdmin()` cả ở render lẫn submit.
 * - Tự động `.trim()` và chặn trùng tên không phân biệt hoa/thường.
 */

import React, { useEffect, useState } from 'react';
import { FolderInput, FolderPlus, Pencil, RefreshCw, X, AlertCircle } from 'lucide-react';
import { OfficialDocument } from '../../services';
import { checkIsAdmin } from '../../components/AdminAuthGuardModal';

export function hasDuplicateCategoryName(
  candidate: string,
  existingCategories: string[],
  excludeCategory?: string
): boolean {
  const normalized = candidate.trim().toLowerCase();
  const excluded = (excludeCategory || '').trim().toLowerCase();
  if (!normalized) return false;
  return existingCategories.some((cat) => {
    const c = cat.trim().toLowerCase();
    if (excluded && c === excluded) return false;
    return c === normalized;
  });
}

export interface MoveDocumentModalProps {
  isOpen: boolean;
  doc: OfficialDocument | null;
  existingCategories: string[];
  isSubmitting: boolean;
  onConfirmMove: (doc: OfficialDocument, targetCategory: string, isNewCategory: boolean) => void;
  onClose: () => void;
}

export const MoveDocumentModal: React.FC<MoveDocumentModalProps> = ({
  isOpen,
  doc,
  existingCategories,
  isSubmitting,
  onConfirmMove,
  onClose,
}) => {
  const [mode, setMode] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [selectedExisting, setSelectedExisting] = useState<string>('');
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (isOpen && doc) {
      setMode('EXISTING');
      const otherCat = existingCategories.find(
        (c) => c.trim().toLowerCase() !== (doc.category || '').trim().toLowerCase()
      );
      setSelectedExisting(otherCat || existingCategories[0] || '');
      setNewCategoryName('');
      setErrorMsg('');
    }
  }, [isOpen, doc, existingCategories]);

  if (!isOpen || !doc || !checkIsAdmin()) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) return;
    setErrorMsg('');

    if (mode === 'NEW') {
      const trimmed = newCategoryName.trim();
      if (!trimmed) {
        setErrorMsg('Vui lòng nhập tên danh mục mới.');
        return;
      }
      if (hasDuplicateCategoryName(trimmed, existingCategories)) {
        setErrorMsg(`Danh mục "${trimmed}" đã tồn tại (không phân biệt hoa/thường). Hãy chọn ở tab Danh mục có sẵn.`);
        return;
      }
      onConfirmMove(doc, trimmed, true);
    } else {
      const target = selectedExisting.trim();
      if (!target) {
        setErrorMsg('Vui lòng chọn một danh mục đích.');
        return;
      }
      if (target.toLowerCase() === (doc.category || '').trim().toLowerCase()) {
        setErrorMsg('Văn bản hiện đã nằm trong danh mục này.');
        return;
      }
      onConfirmMove(doc, target, false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-amber-800">
            <FolderInput className="w-5 h-5 text-amber-700" />
            <h3 className="font-bold text-sm sm:text-base uppercase">Di chuyển danh mục văn bản</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
          <div className="font-bold text-slate-900 line-clamp-2">{doc.title}</div>
          <div className="text-[11px] text-slate-500">
            Danh mục hiện tại: <strong className="text-emerald-800">{doc.category || 'Khác'}</strong>
          </div>
        </div>

        {/* Chọn chế độ: Danh mục có sẵn / Tạo danh mục mới */}
        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('EXISTING');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'EXISTING'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Chọn mục có sẵn
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('NEW');
              setErrorMsg('');
            }}
            className={`py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'NEW'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            + Tạo danh mục mới
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'EXISTING' ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Chọn thư mục đích
              </label>
              <select
                value={selectedExisting}
                onChange={(e) => {
                  setSelectedExisting(e.target.value);
                  setErrorMsg('');
                }}
                className="w-full px-3 py-2.5 text-xs font-semibold border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white"
              >
                {existingCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tên danh mục mới <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                autoFocus
                value={newCategoryName}
                onChange={(e) => {
                  setNewCategoryName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="VD: Luật & Nghị quyết, Điều lệ Mặt trận, Quy định Trung ương..."
                className="w-full px-3 py-2.5 text-xs border border-emerald-300 bg-emerald-50/30 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Hệ thống tự bỏ khoảng trắng thừa và kiểm tra trùng tên (không phân biệt hoa/thường).
              </p>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang chuyển...</span>
                </>
              ) : (
                <span>{mode === 'NEW' ? 'Tạo & Di chuyển vào đây' : 'Xác nhận di chuyển'}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface CreateCategoryModalProps {
  isOpen: boolean;
  existingCategories: string[];
  onConfirmCreate: (newCategoryName: string) => void;
  onClose: () => void;
}

export const CreateCategoryModal: React.FC<CreateCategoryModalProps> = ({
  isOpen,
  existingCategories,
  onConfirmCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen || !checkIsAdmin()) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập tên danh mục mới.');
      return;
    }
    if (hasDuplicateCategoryName(trimmed, existingCategories)) {
      setErrorMsg(`Danh mục "${trimmed}" đã tồn tại (không phân biệt hoa/thường).`);
      return;
    }
    onConfirmCreate(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-emerald-800">
            <FolderPlus className="w-5 h-5 text-emerald-700" />
            <h3 className="font-bold text-sm sm:text-base uppercase">Tạo danh mục thư mục mới</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tên thư mục mới <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMsg('');
              }}
              placeholder="VD: Luật, Điều lệ Mặt trận, Quy định Trung ương, Biểu mẫu..."
              className="w-full px-3 py-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Tạo thư mục
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface RenameCategoryModalProps {
  isOpen: boolean;
  oldCategory: string | null;
  docCount: number;
  existingCategories: string[];
  isSubmitting: boolean;
  onConfirmRename: (oldCategory: string, newCategory: string) => void;
  onClose: () => void;
}

export const RenameCategoryModal: React.FC<RenameCategoryModalProps> = ({
  isOpen,
  oldCategory,
  docCount,
  existingCategories,
  isSubmitting,
  onConfirmRename,
  onClose,
}) => {
  const [nextName, setNextName] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen && oldCategory) {
      setNextName(oldCategory);
      setErrorMsg('');
    }
  }, [isOpen, oldCategory]);

  if (!isOpen || !oldCategory || !checkIsAdmin()) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) return;
    const trimmed = nextName.trim();
    if (!trimmed) {
      setErrorMsg('Tên danh mục không được để trống.');
      return;
    }
    if (trimmed === oldCategory.trim()) {
      setErrorMsg('Tên mới giống hệt tên hiện tại.');
      return;
    }
    if (hasDuplicateCategoryName(trimmed, existingCategories, oldCategory)) {
      setErrorMsg(`Danh mục "${trimmed}" đã tồn tại (không phân biệt hoa/thường).`);
      return;
    }
    onConfirmRename(oldCategory, trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-indigo-800">
            <Pencil className="w-4 h-4 text-indigo-700" />
            <h3 className="font-bold text-sm sm:text-base uppercase">Đổi tên thư mục danh mục</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600">
          Đổi tên thư mục <strong className="text-slate-900">"{oldCategory}"</strong> sẽ tự động cập
          nhật cho toàn bộ <strong>{docCount} văn bản</strong> bên trong trên Supabase.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Tên thư mục mới <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={nextName}
              onChange={(e) => {
                setNextName(e.target.value);
                setErrorMsg('');
              }}
              className="w-full px-3 py-2.5 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-600 outline-none"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang đổi tên...</span>
                </>
              ) : (
                <span>Lưu tên mới</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
