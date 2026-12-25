import React, { useState, useMemo } from 'react';
import {
  HeartHandshake,
  Camera,
  Trash2,
  Send,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  Image as ImageIcon,
  X,
  MapPin,
  Phone,
  User,
  Mail,
  Plus,
  Calendar,
  BarChart3,
  Lock,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import {
  submitHardshipProposal,
  fetchHardshipDashboardData,
  updateHardshipCaseStatus,
  HardshipCaseItem,
} from '../services/hardshipSupportService';
import {
  addNotificationRecipient,
  toggleNotificationRecipient,
  removeNotificationRecipient,
  NotificationRecipient,
} from '../services/feedbackService';
import {
  compressImageFile,
  CompressedImagePayload,
} from '../utils/mediaCompressor';
import { AdminAuthGuardModal, checkIsAdmin } from './AdminAuthGuardModal';

interface HardshipSupportPanelProps {
  onShowToast?: (msg: string) => void;
}

const MAX_IMAGES = 10;

const KHU_PHO_LIST = Array.from({ length: 18 }, (_, i) => `Khu phố ${i + 1}`);

function extractDatePart(createdAt?: string): string {
  if (!createdAt) return 'Không rõ';
  const match = createdAt.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
  if (match) return match[1];
  const isoMatch = createdAt.match(/(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) {
    const [y, m, d] = isoMatch[1].split('-');
    return `${d}/${m}/${y}`;
  }
  return createdAt.split(' ')[0] || 'Không rõ';
}

function getTodayDateVi(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}

function normalizeStatusKey(status?: string): 'moi_de_xuat' | 'dang_xac_minh' | 'da_ho_tro' {
  const s = (status || '').toLowerCase().trim();
  if (s === 'dang_xac_minh' || s.includes('xác minh')) return 'dang_xac_minh';
  if (s === 'da_ho_tro' || s.includes('đã hỗ trợ')) return 'da_ho_tro';
  return 'moi_de_xuat';
}

export const HardshipSupportPanel: React.FC<HardshipSupportPanelProps> = ({ onShowToast }) => {
  // Trường dữ liệu đề xuất hỗ trợ khó khăn đột xuất
  const [khuPho, setKhuPho] = useState('Khu phố 1');
  const [proposer, setProposer] = useState('');
  const [personName, setPersonName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [situation, setSituation] = useState('');

  // Ảnh chụp thực tế (1 - 10 ảnh, tự nén nhẹ)
  const [images, setImages] = useState<CompressedImagePayload[]>([]);
  const [isCompressingImages, setIsCompressingImages] = useState(false);

  // Trạng thái gửi form
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    id: string;
    message: string;
  } | null>(null);

  // Quản trị viên (Xem tổng hợp & danh sách đề xuất + Email nhận thông báo)
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [adminTab, setAdminTab] = useState<'CASES' | 'RECIPIENTS'>('CASES');
  const [caseList, setCaseList] = useState<HardshipCaseItem[]>([]);
  const [recipients, setRecipients] = useState<NotificationRecipient[]>([]);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);

  // Bộ lọc trong bảng quản trị
  const [filterDate, setFilterDate] = useState<string>('ALL');
  const [filterKhuPho, setFilterKhuPho] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  // Form thêm Email nhận thông báo
  const [newRecEmail, setNewRecEmail] = useState('');
  const [newRecName, setNewRecName] = useState('');
  const [isUpdatingRecipients, setIsUpdatingRecipients] = useState(false);

  const toast = (msg: string) => {
    if (onShowToast) onShowToast(msg);
  };

  // --- XỬ LÝ CHỌN / CHỤP ẢNH ---
  const handleSelectImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      toast(`Chỉ được đính kèm tối đa ${MAX_IMAGES} hình ảnh cho mỗi đề xuất.`);
      return;
    }

    const toProcess = files.slice(0, remaining);
    if (files.length > remaining) {
      toast(`Đã chọn ${files.length} ảnh — hệ thống chỉ lấy thêm ${remaining} ảnh để đủ tối đa ${MAX_IMAGES} ảnh.`);
    }

    setIsCompressingImages(true);
    try {
      const compressedList: CompressedImagePayload[] = [];
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImageFile(file);
        compressedList.push(compressed);
      }
      if (compressedList.length > 0) {
        setImages((prev) => [...prev, ...compressedList].slice(0, MAX_IMAGES));
        toast(`Đã nén nhẹ và đính kèm ${compressedList.length} hình ảnh.`);
      }
    } catch (err) {
      console.error(err);
      toast('Không thể xử lý một số hình ảnh. Vui lòng thử lại.');
    } finally {
      setIsCompressingImages(false);
    }
  };

  const handleRemoveImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  // --- GỬI ĐỀ XUẤT HỖ TRỢ ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName.trim()) {
      toast('Vui lòng nhập họ và tên người gặp khó khăn.');
      return;
    }
    if (!address.trim()) {
      toast('Vui lòng nhập địa chỉ cư trú của người gặp khó khăn.');
      return;
    }
    if (!situation.trim()) {
      toast('Vui lòng mô tả hoàn cảnh khó khăn đột xuất cần hỗ trợ.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitHardshipProposal({
        khuPho,
        proposer: proposer.trim(),
        personName: personName.trim(),
        birthYear: birthYear.trim(),
        address: address.trim(),
        phone: phone.trim(),
        situation: situation.trim(),
        images: images.map((img) => ({
          name: img.name,
          mimeType: img.mimeType,
          base64: img.base64,
        })),
      });

      if (res.success) {
        setSubmitResult({
          id: res.data.id,
          message: res.message,
        });
        toast('Đã gửi đề xuất hỗ trợ khó khăn đột xuất thành công!');
      } else {
        toast('Không thể gửi đề xuất lúc này. Vui lòng thử lại.');
      }
    } catch (err) {
      console.error(err);
      toast('Có lỗi xảy ra khi gửi đề xuất. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setPersonName('');
    setBirthYear('');
    setAddress('');
    setPhone('');
    setSituation('');
    setImages([]);
    setSubmitResult(null);
  };

  // --- QUẢN TRỊ VIÊN ---
  const loadAdminData = async () => {
    setIsLoadingAdmin(true);
    try {
      const data = await fetchHardshipDashboardData();
      setCaseList(data.cases);
      setRecipients(data.recipients);
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  const handleOpenAdmin = () => {
    if (checkIsAdmin()) {
      setShowAdminModal(true);
      loadAdminData();
    } else {
      setIsAdminAuthOpen(true);
    }
  };

  const handleAdminAuthenticated = () => {
    setIsAdminAuthOpen(false);
    setShowAdminModal(true);
    loadAdminData();
  };

  const handleStatusChange = async (
    id: string,
    nextStatus: 'moi_de_xuat' | 'dang_xac_minh' | 'da_ho_tro'
  ) => {
    setCaseList((prev) => prev.map((c) => (c.id === id ? { ...c, status: nextStatus } : c)));
    await updateHardshipCaseStatus(id, nextStatus);
    toast('Đã cập nhật trạng thái hỗ trợ.');
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecEmail.trim() || !newRecEmail.includes('@')) {
      toast('Vui lòng nhập địa chỉ Email hợp lệ.');
      return;
    }
    setIsUpdatingRecipients(true);
    try {
      const res = await addNotificationRecipient(newRecEmail.trim(), newRecName.trim());
      if (res.success) {
        setRecipients(res.recipients);
        setNewRecEmail('');
        setNewRecName('');
      }
      toast(res.message);
    } finally {
      setIsUpdatingRecipients(false);
    }
  };

  const handleToggleRecipient = async (rec: NotificationRecipient) => {
    setIsUpdatingRecipients(true);
    try {
      const res = await toggleNotificationRecipient(rec.email, !rec.active);
      if (res.success) setRecipients(res.recipients);
      toast(res.message);
    } finally {
      setIsUpdatingRecipients(false);
    }
  };

  const handleRemoveRecipient = async (email: string) => {
    if (!window.confirm(`Xóa email "${email}" khỏi danh sách nhận thông báo?`)) return;
    setIsUpdatingRecipients(true);
    try {
      const res = await removeNotificationRecipient(email);
      if (res.success) setRecipients(res.recipients);
      toast(res.message);
    } finally {
      setIsUpdatingRecipients(false);
    }
  };

  // --- THỐNG KÊ TỔNG HỢP ---
  const stats = useMemo(() => {
    const today = getTodayDateVi();
    let todayCount = 0;
    let newCount = 0;
    let verifyingCount = 0;
    let supportedCount = 0;
    const byDateMap: Record<string, number> = {};

    for (const item of caseList) {
      const dateStr = extractDatePart(item.createdAt);
      byDateMap[dateStr] = (byDateMap[dateStr] || 0) + 1;
      if (dateStr === today) todayCount++;

      const st = normalizeStatusKey(item.status);
      if (st === 'da_ho_tro') supportedCount++;
      else if (st === 'dang_xac_minh') verifyingCount++;
      else newCount++;
    }

    const byDate = Object.entries(byDateMap).sort((a, b) => {
      const parse = (s: string) => {
        const parts = s.split('/');
        if (parts.length === 3) return new Date(+parts[2], +parts[1] - 1, +parts[0]).getTime();
        return 0;
      };
      return parse(b[0]) - parse(a[0]);
    });

    return {
      total: caseList.length,
      todayCount,
      newCount,
      verifyingCount,
      supportedCount,
      byDate,
    };
  }, [caseList]);

  const filteredCases = useMemo(() => {
    return caseList.filter((item) => {
      if (filterKhuPho !== 'ALL' && item.khuPho !== filterKhuPho) return false;
      if (filterStatus !== 'ALL' && normalizeStatusKey(item.status) !== filterStatus) return false;
      if (filterDate !== 'ALL' && extractDatePart(item.createdAt) !== filterDate) return false;
      return true;
    });
  }, [caseList, filterKhuPho, filterStatus, filterDate]);

  return (
    <div className="bg-white rounded-3xl p-5 sm:p-8 shadow-sm border border-gray-100 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-6 pb-5 border-b border-gray-100">
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 leading-tight">
                ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT
              </h2>
              <p className="text-xs font-semibold text-rose-600 mt-0.5">
                Kênh tiếp nhận nhanh từ Ban Công tác Mặt trận 18 Khu phố
              </p>
            </div>
          </div>
          <p className="text-sm text-gray-500 leading-relaxed">
            Khu phố gửi thông tin hộ gia đình, cá nhân gặp khó khăn đột xuất (bệnh nặng, tai nạn, hỏa hoạn, mất việc...) kèm hình ảnh thực tế để Ủy ban MTTQ Việt Nam Phường Bình Tiên kịp thời xác minh, chăm lo hỗ trợ.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdmin}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-rose-50 text-gray-700 hover:text-rose-700 text-xs font-bold border border-gray-200 hover:border-rose-200 transition-colors shrink-0 self-start"
          title="Dành cho cán bộ được phân quyền xem tổng hợp và quản lý đề xuất hỗ trợ"
        >
          <Lock className="w-3.5 h-3.5" />
          Quản trị
        </button>
      </div>

      {/* Màn hình xác nhận sau khi gửi thành công */}
      {submitResult ? (
        <div className="py-8 px-4 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h3 className="text-xl font-bold text-gray-900">
            Đã tiếp nhận đề xuất hỗ trợ!
          </h3>
          <p className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed">
            {submitResult.message}
          </p>
          <div className="inline-block px-4 py-1.5 rounded-full bg-gray-100 text-gray-600 text-xs font-mono font-bold">
            Mã đề xuất: {submitResult.id}
          </div>
          <div className="pt-3">
            <button
              type="button"
              onClick={handleResetForm}
              className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              Gửi thêm đề xuất trường hợp khác
            </button>
          </div>
        </div>
      ) : (
        /* Form gửi đề xuất */
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Khu phố & Cán bộ đề xuất */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-rose-50/50 border border-rose-100">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Khu phố đề xuất <span className="text-rose-600">*</span>
              </label>
              <select
                value={khuPho}
                onChange={(e) => setKhuPho(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              >
                {KHU_PHO_LIST.map((kp) => (
                  <option key={kp} value={kp}>
                    {kp}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Cán bộ khu phố đề xuất <span className="text-gray-400 font-normal">(Không bắt buộc)</span>
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={proposer}
                  onChange={(e) => setProposer(e.target.value)}
                  placeholder="VD: Nguyễn Văn A - Trưởng Ban CTMT"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Thông tin người gặp khó khăn */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Họ và tên người gặp khó khăn <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Nhập đầy đủ họ và tên..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Năm sinh
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="VD: 1965"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Địa chỉ cư trú hiện tại <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, hẻm, tên đường..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Số điện thoại liên hệ
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="SĐT người khó khăn hoặc người thân..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Hoàn cảnh khó khăn */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Hoàn cảnh khó khăn đột xuất & nhu cầu cần hỗ trợ <span className="text-rose-600">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={situation}
              onChange={(e) => setSituation(e.target.value)}
              placeholder="Mô tả rõ tình trạng hiện tại (bệnh hiểm nghèo, tai nạn, neo đơn, mất nguồn thu nhập, hỏa hoạn...) và đề xuất hình thức hỗ trợ (nhu yếu phẩm, kinh phí khám chữa bệnh, thẻ BHYT...)"
              className="w-full px-3.5 py-3 rounded-xl border border-gray-200 bg-gray-50/50 focus:bg-white text-sm text-gray-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
            />
          </div>

          {/* Chụp ảnh / đính kèm ảnh thực tế */}
          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-rose-600" />
                  Hình ảnh thực tế hoàn cảnh ({images.length}/{MAX_IMAGES} ảnh)
                </div>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Khu phố có thể chụp ảnh trực tiếp bằng điện thoại hoặc chọn từ thư viện (hệ thống tự nén nhẹ để gửi nhanh).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{isCompressingImages ? 'Đang nén ảnh...' : 'Chụp / Chọn ảnh'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={isCompressingImages || images.length >= MAX_IMAGES}
                    onChange={handleSelectImages}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-1">
                {images.map((img, idx) => (
                  <div
                    key={`${img.name}-${idx}`}
                    className="relative group rounded-xl overflow-hidden border border-gray-200 bg-white aspect-square"
                  >
                    <img
                      src={img.previewUrl}
                      alt={`Ảnh hoàn cảnh ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
                      {img.sizeKB} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700"
                      title="Xóa ảnh này"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Nút gửi */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmitting || isCompressingImages}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-bold text-sm shadow-md shadow-rose-200 disabled:opacity-60 transition-all"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Đang gửi đề xuất hỗ trợ...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  GỬI ĐỀ XUẤT HỖ TRỢ KHẨN
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Modal xác thực mật khẩu Quản trị */}
      <AdminAuthGuardModal
        isOpen={isAdminAuthOpen}
        onClose={() => setIsAdminAuthOpen(false)}
        onSuccess={handleAdminAuthenticated}
        actionTitle="Quản trị Đề xuất hỗ trợ khó khăn đột xuất"
      />

      {/* Modal Quản trị Đề xuất hỗ trợ khó khăn */}
      {showAdminModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-rose-700 to-red-800 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <HeartHandshake className="w-6 h-6 text-rose-200 shrink-0" />
                <div>
                  <h3 className="text-base sm:text-lg font-bold leading-tight">
                    QUẢN TRỊ ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT
                  </h3>
                  <p className="text-xs text-rose-100">
                    Theo dõi nhanh trường hợp khó khăn các khu phố & quản lý danh sách Email nhận thông báo
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadAdminData}
                  disabled={isLoadingAdmin}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                  title="Tải lại dữ liệu mới nhất"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingAdmin ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdminModal(false)}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                  title="Đóng"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-5 pt-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => setAdminTab('CASES')}
                className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  adminTab === 'CASES'
                    ? 'border-rose-600 text-rose-700 bg-white'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Tổng hợp & Danh sách ({stats.total})
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('RECIPIENTS')}
                className={`px-4 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  adminTab === 'RECIPIENTS'
                    ? 'border-rose-600 text-rose-700 bg-white'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                <Mail className="w-4 h-4" />
                Người nhận Email thông báo ({recipients.filter((r) => r.active).length})
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {isLoadingAdmin ? (
                <div className="py-16 text-center text-gray-500 space-y-2">
                  <RefreshCw className="w-8 h-8 animate-spin mx-auto text-rose-600" />
                  <p className="text-sm font-medium">Đang tải dữ liệu đề xuất hỗ trợ...</p>
                </div>
              ) : adminTab === 'CASES' ? (
                <>
                  {/* 5 ô thống kê nhanh */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200">
                      <div className="text-[11px] font-bold text-gray-500 uppercase">Tổng số đề xuất</div>
                      <div className="text-2xl font-black text-gray-900 mt-1">{stats.total}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                      <div className="text-[11px] font-bold text-rose-600 uppercase">Hôm nay</div>
                      <div className="text-2xl font-black text-rose-700 mt-1">{stats.todayCount}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                      <div className="text-[11px] font-bold text-amber-700 uppercase">Mới đề xuất</div>
                      <div className="text-2xl font-black text-amber-800 mt-1">{stats.newCount}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
                      <div className="text-[11px] font-bold text-blue-700 uppercase">Đang xác minh</div>
                      <div className="text-2xl font-black text-blue-800 mt-1">{stats.verifyingCount}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 col-span-2 sm:col-span-1">
                      <div className="text-[11px] font-bold text-emerald-700 uppercase">Đã hỗ trợ</div>
                      <div className="text-2xl font-black text-emerald-800 mt-1">{stats.supportedCount}</div>
                    </div>
                  </div>

                  {/* Thống kê theo ngày (bấm để lọc nhanh) */}
                  {stats.byDate.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-gray-50 border border-gray-200/80">
                      <div className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-rose-600" />
                        Số lượng đề xuất theo ngày (bấm vào ngày để lọc nhanh):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFilterDate('ALL')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                            filterDate === 'ALL'
                              ? 'bg-rose-600 text-white'
                              : 'bg-white text-gray-700 border border-gray-200 hover:bg-rose-50'
                          }`}
                        >
                          Tất cả ({stats.total})
                        </button>
                        {stats.byDate.map(([dateStr, count]) => (
                          <button
                            key={dateStr}
                            type="button"
                            onClick={() => setFilterDate(dateStr)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                              filterDate === dateStr
                                ? 'bg-rose-600 text-white'
                                : 'bg-white text-gray-700 border border-gray-200 hover:bg-rose-50'
                            }`}
                          >
                            {dateStr}: {count}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bộ lọc Khu phố & Trạng thái */}
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={filterKhuPho}
                      onChange={(e) => setFilterKhuPho(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 bg-white"
                    >
                      <option value="ALL">Tất cả 18 Khu phố</option>
                      {KHU_PHO_LIST.map((kp) => (
                        <option key={kp} value={kp}>
                          {kp}
                        </option>
                      ))}
                    </select>

                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 bg-white"
                    >
                      <option value="ALL">Tất cả trạng thái</option>
                      <option value="moi_de_xuat">Mới đề xuất</option>
                      <option value="dang_xac_minh">Đang xác minh</option>
                      <option value="da_ho_tro">Đã hỗ trợ</option>
                    </select>

                    {(filterDate !== 'ALL' || filterKhuPho !== 'ALL' || filterStatus !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilterDate('ALL');
                          setFilterKhuPho('ALL');
                          setFilterStatus('ALL');
                        }}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Xóa bộ lọc
                      </button>
                    )}
                  </div>

                  {/* Danh sách các trường hợp khó khăn */}
                  {filteredCases.length === 0 ? (
                    <div className="py-12 text-center text-gray-400 text-sm">
                      Chưa có đề xuất hỗ trợ nào phù hợp bộ lọc hiện tại.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredCases.map((item) => {
                        const statusKey = normalizeStatusKey(item.status);
                        return (
                          <div
                            key={item.id}
                            className="p-4 rounded-2xl border border-gray-200 bg-white hover:border-rose-200 transition-colors space-y-2.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-xs font-bold">
                                    {item.khuPho}
                                  </span>
                                  <span className="text-xs font-mono text-gray-400">{item.id}</span>
                                  <span className="text-xs text-gray-500">{item.createdAt}</span>
                                </div>
                                <h4 className="text-base font-bold text-gray-900 mt-1">
                                  {item.personName}
                                  {item.birthYear ? (
                                    <span className="text-sm font-medium text-gray-500"> (SN: {item.birthYear})</span>
                                  ) : null}
                                </h4>
                              </div>

                              <select
                                value={statusKey}
                                onChange={(e) =>
                                  handleStatusChange(
                                    item.id,
                                    e.target.value as 'moi_de_xuat' | 'dang_xac_minh' | 'da_ho_tro'
                                  )
                                }
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                                  statusKey === 'da_ho_tro'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : statusKey === 'dang_xac_minh'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                <option value="moi_de_xuat">Mới đề xuất</option>
                                <option value="dang_xac_minh">Đang xác minh</option>
                                <option value="da_ho_tro">Đã hỗ trợ</option>
                              </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-gray-600">
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span>{item.address || 'Chưa ghi địa chỉ'}</span>
                              </div>
                              {item.phone && (
                                <div className="flex items-center gap-1.5">
                                  <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                  <a
                                    href={`tel:${item.phone.replace(/\s+/g, '')}`}
                                    className="font-bold text-rose-700 hover:underline"
                                  >
                                    {item.phone}
                                  </a>
                                </div>
                              )}
                              {item.proposer && (
                                <div className="flex items-center gap-1.5 sm:col-span-2">
                                  <UserCheck className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                  <span>Cán bộ đề xuất: <strong>{item.proposer}</strong></span>
                                </div>
                              )}
                            </div>

                            <div className="p-3 rounded-xl bg-gray-50 text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                              {item.situation}
                            </div>

                            {item.imageUrls && item.imageUrls.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {item.imageUrls.map((url, idx) => (
                                  <a
                                    key={idx}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors"
                                  >
                                    <ImageIcon className="w-3.5 h-3.5" />
                                    Xem ảnh {idx + 1}
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                /* Tab Quản lý người nhận Email thông báo */
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong>Tối ưu dung lượng Gmail:</strong> Email thông báo chỉ chứa nội dung tóm tắt + đường link xem ảnh (khoảng <strong>5–8 KB/thư</strong>, không đính kèm ảnh nặng), nên hộp thư Gmail gần như không tốn dung lượng. Danh sách này dùng chung với mục <em>Tiếp nhận ý kiến Nhân dân</em>.
                    </div>
                  </div>

                  <form onSubmit={handleAddRecipient} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="email"
                      required
                      value={newRecEmail}
                      onChange={(e) => setNewRecEmail(e.target.value)}
                      placeholder="Nhập địa chỉ Gmail nhận thông báo..."
                      className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                    />
                    <input
                      type="text"
                      value={newRecName}
                      onChange={(e) => setNewRecName(e.target.value)}
                      placeholder="Họ tên / Chức vụ (không bắt buộc)"
                      className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={isUpdatingRecipients}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4" />
                      Thêm
                    </button>
                  </form>

                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden">
                    {recipients.length === 0 ? (
                      <div className="p-6 text-center text-sm text-gray-400">
                        Chưa có Email nhận thông báo nào. Hãy thêm Email của cán bộ phụ trách ở ô trên.
                      </div>
                    ) : (
                      recipients.map((rec) => (
                        <div
                          key={rec.email}
                          className="px-4 py-3 bg-white flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="text-sm font-bold text-gray-900">{rec.email}</div>
                            {rec.name && <div className="text-xs text-gray-500">{rec.name}</div>}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isUpdatingRecipients}
                              onClick={() => handleToggleRecipient(rec)}
                              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                                rec.active
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200'
                              }`}
                            >
                              {rec.active ? '● Bật' : '○ Tắt'}
                            </button>
                            <button
                              type="button"
                              disabled={isUpdatingRecipients}
                              onClick={() => handleRemoveRecipient(rec.email)}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Xóa email này"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
