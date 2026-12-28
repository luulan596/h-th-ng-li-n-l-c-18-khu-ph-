/**
 * ==============================================================================
 * MODULE ĐỊA CHỈ ĐỎ - MODAL THÊM ĐỊA CHỈ ĐỎ MỚI (ADD MODAL)
 * ==============================================================================
 * Giữ nguyên 100% trường nhập liệu, class CSS và nút bấm của bản gốc.
 */

import React from 'react';
import { Plus, X } from 'lucide-react';
import { checkIsAdmin } from '../../components/AdminAuthGuardModal';
import { NewRedSiteFormData, RED_ADDRESS_CATEGORIES } from './redAddressData';

export interface AddRedAddressModalProps {
  isOpen: boolean;
  form: NewRedSiteFormData;
  onChangeForm: (next: NewRedSiteFormData) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const AddRedAddressModal: React.FC<AddRedAddressModalProps> = ({
  isOpen,
  form,
  onChangeForm,
  onSubmit,
  onClose,
}) => {
  if (!isOpen || !checkIsAdmin()) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) return;
    onSubmit(e);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <h3 className="text-base font-bold uppercase text-red-950 flex items-center gap-2">
            <Plus className="w-5 h-5 text-red-700" />
            <span>Thêm Địa Chỉ Đỏ Mới</span>
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tên Địa chỉ đỏ / Di tích *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => onChangeForm({ ...form, name: e.target.value })}
              placeholder="Nhập tên di tích..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phân loại</label>
              <select
                value={form.category}
                onChange={(e) => onChangeForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
              >
                {RED_ADDRESS_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Địa chỉ</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => onChangeForm({ ...form, address: e.target.value })}
                placeholder="Số nhà, tên đường..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Tóm tắt bối cảnh / Tiểu sử
            </label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => onChangeForm({ ...form, summary: e.target.value })}
              placeholder="Nhập tóm tắt tiểu sử hoặc bối cảnh..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none resize-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Ý nghĩa lịch sử &amp; Giá trị truyền thống
            </label>
            <textarea
              rows={3}
              value={form.history}
              onChange={(e) => onChangeForm({ ...form, history: e.target.value })}
              placeholder="Nội dung ý nghĩa lịch sử chi tiết..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none resize-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Link Ảnh đại diện</label>
            <input
              type="url"
              value={form.imageUrl}
              onChange={(e) => onChangeForm({ ...form, imageUrl: e.target.value })}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Vĩ độ (Latitude)</label>
              <input
                type="text"
                value={form.lat}
                onChange={(e) => onChangeForm({ ...form, lat: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Kinh độ (Longitude)</label>
              <input
                type="text"
                value={form.lng}
                onChange={(e) => onChangeForm({ ...form, lng: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-red-500 outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-xl hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl font-bold cursor-pointer"
            >
              Lưu Di Tích
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
