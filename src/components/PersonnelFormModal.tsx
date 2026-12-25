import React, { useState, useEffect } from 'react';
import { X, Save, UserPlus, Shield, Trash2, AlertTriangle } from 'lucide-react';
import { Personnel } from '../types';
import { OTHER_FORCE_PREFIX, isOtherForce, getOtherForceName } from '../utils/helpers';

const PRESET_FORCES = [
  'Công an',
  'An ninh cơ sở',
  'Quân sự',
  'Y tế',
  'Dân quân tự vệ',
];

interface PersonnelFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (person: Personnel) => void;
  onDelete?: (person: Personnel) => void;
  editingPersonnel: Personnel | null;
  availableKhuPhoList: string[];
  mode?: 'PERSONNEL' | 'OTHER_FORCE';
  existingForceNames?: string[];
}

export const PersonnelFormModal: React.FC<PersonnelFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  editingPersonnel,
  availableKhuPhoList,
  mode = 'PERSONNEL',
  existingForceNames = [],
}) => {
  const isForceMode = mode === 'OTHER_FORCE' || (editingPersonnel ? isOtherForce(editingPersonnel) : false);

  const [formData, setFormData] = useState<Partial<Personnel>>({
    khuPho: 'Khu phố 1',
    hoTen: '',
    namSinhNam: '',
    namSinhNu: '',
    chucDanhMatTran: 'Thành viên',
    chucDanhKhac: '',
    diaChi: '',
    soDienThoai: '',
    isCapUy: false,
  });

  const [forceName, setForceName] = useState<string>('Công an');
  const [customForceName, setCustomForceName] = useState<string>('');
  const [isCustomForce, setIsCustomForce] = useState<boolean>(false);
  const [confirmDeleteStep, setConfirmDeleteStep] = useState<boolean>(false);

  const allForceOptions = React.useMemo(() => {
    const merged = new Set<string>([...PRESET_FORCES, ...existingForceNames.filter(Boolean)]);
    return Array.from(merged);
  }, [existingForceNames]);

  useEffect(() => {
    setConfirmDeleteStep(false);
    if (editingPersonnel) {
      setFormData({
        ...editingPersonnel,
        namSinhNam: editingPersonnel.namSinhNam || (editingPersonnel.gender === 'Nam' ? (editingPersonnel.nam_sinh || editingPersonnel.birthYear || '') : ''),
        namSinhNu: editingPersonnel.namSinhNu || (editingPersonnel.gender === 'Nữ' ? (editingPersonnel.nam_sinh || editingPersonnel.birthYear || '') : ''),
      });
      if (isOtherForce(editingPersonnel)) {
        const extracted = getOtherForceName(editingPersonnel);
        if (allForceOptions.includes(extracted)) {
          setForceName(extracted);
          setIsCustomForce(false);
          setCustomForceName('');
        } else {
          setIsCustomForce(true);
          setCustomForceName(extracted);
        }
      }
    } else {
      setFormData({
        khuPho: isForceMode ? '' : 'Khu phố 1',
        hoTen: '',
        namSinhNam: '',
        namSinhNu: '',
        chucDanhMatTran: isForceMode ? `${OTHER_FORCE_PREFIX} Công an` : 'Thành viên',
        chucDanhKhac: '',
        diaChi: '',
        soDienThoai: '',
        isCapUy: false,
      });
      setForceName('Công an');
      setIsCustomForce(false);
      setCustomForceName('');
    }
  }, [editingPersonnel, isOpen, isForceMode]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.hoTen?.trim() || !formData.soDienThoai?.trim()) {
      alert('Vui lòng nhập Họ tên và Số điện thoại!');
      return;
    }

    let finalChucDanhMatTran = formData.chucDanhMatTran || 'Thành viên';
    if (isForceMode) {
      const chosenForce = (isCustomForce ? customForceName : forceName).trim();
      if (!chosenForce) {
        alert('Vui lòng chọn hoặc nhập tên lực lượng!');
        return;
      }
      finalChucDanhMatTran = `${OTHER_FORCE_PREFIX} ${chosenForce}`;
    }

    const gender: Personnel['gender'] = formData.namSinhNam
      ? 'Nam'
      : formData.namSinhNu
      ? 'Nữ'
      : (formData.gender || '');
    const birthYear = String(formData.namSinhNam || formData.namSinhNu || formData.birthYear || '');

    const newPersonnel: Personnel = {
      id: editingPersonnel ? editingPersonnel.id : `temp_${Date.now()}`,
      stt: editingPersonnel ? editingPersonnel.stt : Math.floor(Math.random() * 100) + 1,
      khuPho: formData.khuPho || '',
      hoTen: formData.hoTen.trim(),
      nam_sinh: birthYear,
      namSinhNam: formData.namSinhNam || '',
      namSinhNu: formData.namSinhNu || '',
      gender,
      birthYear,
      chucDanhMatTran: finalChucDanhMatTran,
      chucDanhKhac: formData.chucDanhKhac?.trim() || '',
      diaChi: formData.diaChi?.trim() || '',
      soDienThoai: formData.soDienThoai.trim(),
      isCapUy: isForceMode ? false : !!formData.isCapUy,
    };

    onSave(newPersonnel);
    onClose();
  };

  const handleConfirmDelete = () => {
    if (editingPersonnel && onDelete) {
      onDelete(editingPersonnel);
      setConfirmDeleteStep(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
        
        {/* Header */}
        <div className={`p-4 text-white flex items-center justify-between border-b-2 shrink-0 ${
          isForceMode
            ? 'bg-gradient-to-r from-sky-950 via-blue-900 to-sky-950 border-sky-400'
            : 'bg-gradient-to-r from-red-950 via-red-900 to-red-950 border-amber-500'
        }`}>
          <div className="flex items-center gap-2">
            {isForceMode ? (
              <Shield className="w-5 h-5 text-sky-300" />
            ) : (
              <UserPlus className="w-5 h-5 text-amber-400" />
            )}
            <h3 className={`text-sm font-bold uppercase tracking-wider ${isForceMode ? 'text-sky-100' : 'text-amber-200'}`}>
              {editingPersonnel
                ? (isForceMode ? 'CẬP NHẬT LỰC LƯỢNG PHỐI HỢP' : 'CẬP NHẬT / THAY THẾ CÁN BỘ')
                : (isForceMode ? 'THÊM LỰC LƯỢNG KHÁC VÀO DANH BẠ' : 'THÊM CÁN BỘ MỚI VÀO DANH BẠ')}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 rounded bg-white/10 text-white hover:bg-white/20 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs sm:text-sm overflow-y-auto">
          
          {isForceMode ? (
            <>
              {/* Force selector */}
              <div className="bg-sky-50/80 border border-sky-200 rounded-xl p-3 space-y-2.5">
                <label className="block font-bold uppercase text-[10px] tracking-wider text-sky-900">
                  Chọn lực lượng phối hợp (*)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {allForceOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setForceName(opt);
                        setIsCustomForce(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                        !isCustomForce && forceName === opt
                          ? 'bg-sky-700 text-white border-sky-800 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-100'
                      }`}
                    >
                      🛡️ {opt}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsCustomForce(true)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                      isCustomForce
                        ? 'bg-amber-500 text-slate-950 border-amber-600 shadow-xs'
                        : 'bg-white text-slate-700 border-dashed border-slate-300 hover:bg-amber-50'
                    }`}
                  >
                    + Lực lượng mới...
                  </button>
                </div>

                {isCustomForce && (
                  <input
                    type="text"
                    required
                    value={customForceName}
                    onChange={(e) => setCustomForceName(e.target.value)}
                    placeholder="Nhập tên lực lượng mới (VD: Bảo vệ dân phố, PCCC...)"
                    className="w-full p-2 bg-white border border-sky-300 rounded-lg focus:border-sky-600 focus:outline-none text-xs font-bold text-slate-900"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Địa bàn / Khu phố phụ trách */}
                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">
                    Địa bàn / Khu phố phụ trách
                  </label>
                  <select
                    value={formData.khuPho || ''}
                    onChange={(e) => setFormData({ ...formData, khuPho: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-sky-600 focus:outline-none text-xs font-medium"
                  >
                    <option value="">Toàn Phường Bình Tiên</option>
                    {availableKhuPhoList.map((kp) => (
                      <option key={kp} value={kp}>{kp}</option>
                    ))}
                  </select>
                </div>

                {/* Chức vụ trong lực lượng */}
                <div>
                  <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">
                    Chức vụ / Vai trò
                  </label>
                  <input
                    type="text"
                    value={formData.chucDanhKhac || ''}
                    onChange={(e) => setFormData({ ...formData, chucDanhKhac: e.target.value })}
                    placeholder="VD: Cảnh sát khu vực, Tổ trưởng..."
                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-sky-600 focus:outline-none text-xs"
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {/* Khu Phố */}
              <div>
                <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Khu phố / Đơn vị (*)</label>
                <select
                  value={formData.khuPho || ''}
                  onChange={(e) => setFormData({ ...formData, khuPho: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs font-medium"
                >
                  <option value="">Cơ quan Phường (Thường trực / Chuyên viên)</option>
                  {availableKhuPhoList.map((kp) => (
                    <option key={kp} value={kp}>{kp}</option>
                  ))}
                </select>
              </div>

              {/* Chức danh Mặt Trận */}
              <div>
                <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Chức danh Mặt trận (*)</label>
                <select
                  value={formData.chucDanhMatTran}
                  onChange={(e) => setFormData({ ...formData, chucDanhMatTran: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs font-bold"
                >
                  <option value="Chủ tịch UBMTTQVN phường">⭐ Chủ tịch UBMTTQVN phường</option>
                  <option value="Phó Chủ tịch UBMTTQVN phường">⭐ Phó Chủ tịch UBMTTQVN phường</option>
                  <option value="Chuyên viên UBMTTQVN phường">💼 Chuyên viên UBMTTQVN phường</option>
                  <option value="Trưởng ban">👑 Trưởng ban</option>
                  <option value="Phó Trưởng ban">🎖️ Phó Trưởng ban</option>
                  <option value="Thành viên">Thành viên</option>
                </select>
              </div>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Họ và tên (*)</label>
            <input
              type="text"
              required
              value={formData.hoTen || ''}
              onChange={(e) => setFormData({ ...formData, hoTen: e.target.value })}
              placeholder="VD: Nguyễn Văn An"
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs font-bold text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Year of Birth - Male */}
            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Năm sinh (Nam)</label>
              <input
                type="number"
                value={formData.namSinhNam || ''}
                onChange={(e) => setFormData({ ...formData, namSinhNam: e.target.value, namSinhNu: e.target.value ? '' : formData.namSinhNu })}
                placeholder="VD: 1968"
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs"
              />
            </div>

            {/* Year of Birth - Female */}
            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Năm sinh (Nữ)</label>
              <input
                type="number"
                value={formData.namSinhNu || ''}
                onChange={(e) => setFormData({ ...formData, namSinhNu: e.target.value, namSinhNam: e.target.value ? '' : formData.namSinhNam })}
                placeholder="VD: 1970"
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs"
              />
            </div>
          </div>

          {/* Phone Number */}
          <div>
            <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Số điện thoại (*)</label>
            <input
              type="tel"
              required
              value={formData.soDienThoai || ''}
              onChange={(e) => setFormData({ ...formData, soDienThoai: e.target.value })}
              placeholder="VD: 0908808419"
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-slate-900 text-xs focus:border-red-600 focus:outline-none"
            />
          </div>

          {/* Other Roles (Only for standard personnel mode; force mode has it above) */}
          {!isForceMode && (
            <div>
              <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Các chức danh kiêm nhiệm khác</label>
              <input
                type="text"
                value={formData.chucDanhKhac || ''}
                onChange={(e) => setFormData({ ...formData, chucDanhKhac: e.target.value })}
                placeholder="VD: Chi hội Trưởng Chi hội Cựu chiến binh / Bí thư Chi đoàn..."
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs"
              />
            </div>
          )}

          {/* Address */}
          <div>
            <label className="block font-bold uppercase text-[10px] tracking-wider text-slate-700 mb-1">Địa chỉ cư trú / Trụ sở</label>
            <input
              type="text"
              value={formData.diaChi || ''}
              onChange={(e) => setFormData({ ...formData, diaChi: e.target.value })}
              placeholder="VD: 1378/39 Võ Văn Kiệt"
              className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg focus:border-red-600 focus:outline-none text-xs"
            />
          </div>

          {/* Is Cap Uy Toggle */}
          {!isForceMode && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="isCapUy"
                checked={!!formData.isCapUy}
                onChange={(e) => setFormData({ ...formData, isCapUy: e.target.checked })}
                className="w-4 h-4 text-red-700 rounded border-slate-300 focus:ring-red-600"
              />
              <label htmlFor="isCapUy" className="font-bold text-red-700 text-xs flex items-center gap-1 cursor-pointer">
                <span>🏛️</span> Là Đại diện Cấp ủy Chi bộ Khu phố
              </label>
            </div>
          )}

          {/* Confirm Delete Banner */}
          {confirmDeleteStep && editingPersonnel && (
            <div className="p-3 bg-red-50 border border-red-300 rounded-xl space-y-2">
              <div className="flex items-start gap-2 text-xs text-red-900 font-semibold">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>
                  Xác nhận xóa vĩnh viễn <strong>{editingPersonnel.hoTen}</strong> khỏi danh bạ Supabase? Hành động này không thể hoàn tác.
                </span>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStep(false)}
                  className="px-3 py-1 bg-white border border-slate-300 text-slate-700 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  Xác nhận xóa
                </button>
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            <div>
              {editingPersonnel && onDelete && !confirmDeleteStep && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteStep(true)}
                  className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-bold uppercase cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className={`px-5 py-2 text-white rounded-lg text-xs font-bold uppercase flex items-center gap-1.5 shadow cursor-pointer ${
                  isForceMode
                    ? 'bg-sky-700 hover:bg-sky-800'
                    : 'bg-red-800 hover:bg-red-900 text-amber-100'
                }`}
              >
                <Save className="w-4 h-4 text-amber-300" />
                <span>{editingPersonnel ? 'Lưu thay đổi' : 'Thêm vào danh bạ'}</span>
              </button>
            </div>
          </div>

        </form>

      </div>
    </div>
  );
};
