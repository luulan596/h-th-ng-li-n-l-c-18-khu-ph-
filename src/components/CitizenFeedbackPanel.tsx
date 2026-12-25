import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MessageSquareQuote,
  Mic,
  Square,
  Trash2,
  Camera,
  Send,
  CheckCircle2,
  RefreshCw,
  Settings,
  ExternalLink,
  Volume2,
  Image as ImageIcon,
  X,
  Inbox,
  MapPin,
  Phone,
  User,
  Sparkles,
  Mail,
  Plus,
  Calendar,
  BarChart3,
  Lock,
} from 'lucide-react';
import {
  submitCitizenFeedbackToSheet,
  fetchFeedbackDashboardData,
  updateFeedbackStatusInSheet,
  addNotificationRecipient,
  toggleNotificationRecipient,
  removeNotificationRecipient,
  getFeedbackScriptUrl,
  setFeedbackScriptUrl,
  SheetFeedbackItem,
  NotificationRecipient,
} from '../services/feedbackService';
import {
  compressImageFile,
  blobToBase64,
  CompressedImagePayload,
} from '../utils/mediaCompressor';
import { AdminAuthGuardModal, checkIsAdmin } from './AdminAuthGuardModal';

interface CitizenFeedbackPanelProps {
  onShowToast?: (msg: string) => void;
}

const MAX_IMAGES = 10;
const MAX_RECORD_SECONDS = 120; // Tối đa 2 phút để file ghi âm nhẹ (~300-450 KB)

export const CitizenFeedbackPanel: React.FC<CitizenFeedbackPanelProps> = ({ onShowToast }) => {
  // 5 trường cơ bản theo yêu cầu
  const [senderName, setSenderName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [khuPho, setKhuPho] = useState('Khu phố 1');
  const [content, setContent] = useState('');

  // Ghi âm giọng nói (MediaRecorder)
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<any>(null);

  // Nói thành chữ (Web Speech API tiếng Việt)
  const [isListeningSpeech, setIsListeningSpeech] = useState(false);
  const speechRecRef = useRef<any>(null);

  // Đính kèm hình ảnh (1 - 10 ảnh, tự động nén nhẹ)
  const [images, setImages] = useState<CompressedImagePayload[]>([]);
  const [isCompressingImages, setIsCompressingImages] = useState(false);

  // Trạng thái gửi form
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<{
    syncedToSheet: boolean;
    message: string;
    id: string;
  } | null>(null);

  // Khu vực Quản trị viên (Xem danh sách Google Sheet & Cấu hình link Apps Script)
  const [isAdminAuthOpen, setIsAdminAuthOpen] = useState(false);
  const [pendingAdminPanel, setPendingAdminPanel] = useState<'INBOX' | 'CONFIG' | null>(null);
  const [showAdminInbox, setShowAdminInbox] = useState(false);
  const [showScriptConfig, setShowScriptConfig] = useState(false);
  const [scriptUrlInput, setScriptUrlInput] = useState(() => getFeedbackScriptUrl());
  const [feedbackList, setFeedbackList] = useState<SheetFeedbackItem[]>([]);
  const [recipients, setRecipients] = useState<NotificationRecipient[]>([]);
  const [adminTab, setAdminTab] = useState<'LIST' | 'RECIPIENTS'>('LIST');
  const [filterDate, setFilterDate] = useState<string>('ALL');
  const [filterKhuPho, setFilterKhuPho] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [newRecEmail, setNewRecEmail] = useState('');
  const [newRecName, setNewRecName] = useState('');
  const [isUpdatingRecipients, setIsUpdatingRecipients] = useState(false);
  const [isLoadingInbox, setIsLoadingInbox] = useState(false);

  const toast = (msg: string) => {
    if (onShowToast) onShowToast(msg);
  };

  // Dọn dẹp URL & recorder khi unmount
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (speechRecRef.current) {
        try { speechRecRef.current.stop(); } catch {}
      }
    };
  }, [audioUrl]);

  // --- 1. GHI ÂM GIỌNG NÓI ---
  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast('Trình duyệt này chưa hỗ trợ ghi âm trực tiếp.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';

      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: 32000, // 32 kbps -> rõ giọng nói, 1 phút chỉ ~240 KB
      });

      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: finalMime });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        setIsRecording(false);
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);

      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev + 1 >= MAX_RECORD_SECONDS) {
            stopRecording();
            return MAX_RECORD_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      console.warn('[Feedback] Lỗi mở micro:', err);
      toast('Không thể mở micro. Vui lòng cấp quyền Micro trên trình duyệt.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
  };

  const clearRecording = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordSeconds(0);
  };

  // --- 2. NÓI THÀNH CHỮ (SPEECH-TO-TEXT TIẾNG VIỆT) ---
  const toggleSpeechToText = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast('Trình duyệt không hỗ trợ chuyển giọng nói thành chữ — bạn hãy dùng nút Ghi âm bên cạnh nhé!');
      return;
    }

    if (isListeningSpeech) {
      try { speechRecRef.current?.stop(); } catch {}
      setIsListeningSpeech(false);
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript + ' ';
          }
        }
        if (transcript.trim()) {
          setContent((prev) => (prev ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
        }
      };
      rec.onerror = () => {
        setIsListeningSpeech(false);
      };
      rec.onend = () => {
        setIsListeningSpeech(false);
      };
      speechRecRef.current = rec;
      rec.start();
      setIsListeningSpeech(true);
      toast('Đang lắng nghe tiếng Việt... Hãy nói nội dung kiến nghị của bạn!');
    } catch {
      setIsListeningSpeech(false);
      toast('Không khởi động được tính năng Nói thành chữ.');
    }
  };

  // --- 3. CHỌN & TỰ ĐỘNG NÉN TỐI ĐA 10 ẢNH ---
  const handleSelectImages = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const remainingSlots = MAX_IMAGES - images.length;
    if (remainingSlots <= 0) {
      toast(`Chỉ được đính kèm tối đa ${MAX_IMAGES} hình ảnh cho mỗi lần gửi.`);
      return;
    }

    const files = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      toast(`Đã tự động chọn ${remainingSlots} ảnh đầu tiên (tối đa ${MAX_IMAGES} ảnh).`);
    }

    setIsCompressingImages(true);
    try {
      const compressedList: CompressedImagePayload[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        if (file.size > 15 * 1024 * 1024) {
          toast(`Ảnh "${file.name}" quá lớn (> 15 MB), đã bỏ qua.`);
          continue;
        }
        const compressed = await compressImageFile(file, 1280, 0.72);
        compressedList.push(compressed);
      }
      if (compressedList.length > 0) {
        setImages((prev) => [...prev, ...compressedList]);
      }
    } catch (err: any) {
      toast(err?.message || 'Có lỗi khi nén hình ảnh.');
    } finally {
      setIsCompressingImages(false);
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  // --- 4. GỬI Ý KIẾN LÊN GOOGLE SHEET + GOOGLE DRIVE ---
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRecording) {
      toast('Vui lòng bấm Dừng ghi âm trước khi gửi ý kiến.');
      return;
    }
    if (!content.trim() && !audioBlob) {
      toast('Vui lòng nhập Nội dung kiến nghị hoặc ghi âm giọng nói!');
      return;
    }

    setIsSubmitting(true);
    try {
      let audioPayload: { base64: string; mimeType: string } | null = null;
      if (audioBlob) {
        const audioBase64 = await blobToBase64(audioBlob);
        audioPayload = {
          base64: audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
        };
      }

      const res = await submitCitizenFeedbackToSheet({
        senderName,
        phone,
        address,
        khuPho,
        content,
        audio: audioPayload,
        images: images.map((img) => ({
          name: img.name,
          mimeType: img.mimeType,
          base64: img.base64,
        })),
      });

      setSubmitResult({
        syncedToSheet: res.syncedToSheet,
        message: res.message,
        id: res.data.id,
      });
      toast(res.message);

      // Reset form
      setSenderName('');
      setPhone('');
      setAddress('');
      setKhuPho('Khu phố 1');
      setContent('');
      clearRecording();
      setImages([]);
    } catch (err: any) {
      toast('Lỗi khi gửi ý kiến: ' + (err?.message || 'Vui lòng thử lại.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- 5. QUẢN TRỊ VIÊN XEM Ý KIẾN & CẤU HÌNH LINK GOOGLE APPS SCRIPT ---
  const openAdminAction = (panel: 'INBOX' | 'CONFIG') => {
    if (checkIsAdmin()) {
      if (panel === 'INBOX') {
        setShowAdminInbox(true);
        loadInbox();
      } else {
        setScriptUrlInput(getFeedbackScriptUrl());
        setShowScriptConfig(true);
      }
    } else {
      setPendingAdminPanel(panel);
      setIsAdminAuthOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    const target = pendingAdminPanel;
    setPendingAdminPanel(null);
    if (target === 'INBOX') {
      setShowAdminInbox(true);
      loadInbox();
    } else if (target === 'CONFIG') {
      setScriptUrlInput(getFeedbackScriptUrl());
      setShowScriptConfig(true);
    }
  };

  const loadInbox = async () => {
    setIsLoadingInbox(true);
    try {
      const { feedbacks, recipients: recList } = await fetchFeedbackDashboardData();
      setFeedbackList(feedbacks);
      setRecipients(recList);
    } finally {
      setIsLoadingInbox(false);
    }
  };

  const extractDateOnly = (createdAt?: string): string => {
    if (!createdAt) return 'Không rõ ngày';
    const m = createdAt.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
    if (m) return m[1];
    return createdAt.split(' ')[0] || 'Không rõ ngày';
  };

  const feedbackStats = useMemo(() => {
    const now = new Date();
    const todayStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    let todayCount = 0;
    let pendingCount = 0;
    let processingCount = 0;
    let resolvedCount = 0;
    const byDateMap = new Map<string, number>();

    feedbackList.forEach((item) => {
      const dStr = extractDateOnly(item.createdAt);
      byDateMap.set(dStr, (byDateMap.get(dStr) || 0) + 1);
      if (dStr === todayStr) todayCount++;
      if (item.status === 'dang_xu_ly') processingCount++;
      else if (item.status === 'da_giai_quyet') resolvedCount++;
      else pendingCount++;
    });

    const byDate = Array.from(byDateMap.entries());
    return {
      total: feedbackList.length,
      todayCount,
      pendingCount,
      processingCount,
      resolvedCount,
      byDate,
    };
  }, [feedbackList]);

  const filteredFeedbackList = useMemo(() => {
    return feedbackList.filter((item) => {
      if (filterDate !== 'ALL' && extractDateOnly(item.createdAt) !== filterDate) return false;
      if (filterKhuPho !== 'ALL' && item.khuPho !== filterKhuPho) return false;
      if (filterStatus !== 'ALL' && item.status !== filterStatus) return false;
      return true;
    });
  }, [feedbackList, filterDate, filterKhuPho, filterStatus]);

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecEmail.trim() || !newRecEmail.includes('@')) {
      toast('Vui lòng nhập địa chỉ Email hợp lệ!');
      return;
    }
    setIsUpdatingRecipients(true);
    try {
      const res = await addNotificationRecipient(newRecEmail, newRecName);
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
    const nextActive = !rec.active;
    setRecipients((prev) => prev.map((r) => (r.email === rec.email ? { ...r, active: nextActive } : r)));
    setIsUpdatingRecipients(true);
    try {
      const res = await toggleNotificationRecipient(rec.email, nextActive);
      if (res.success && res.recipients.length > 0) {
        setRecipients(res.recipients);
      }
      toast(res.message);
    } finally {
      setIsUpdatingRecipients(false);
    }
  };

  const handleRemoveRecipient = async (email: string) => {
    if (!window.confirm(`Xóa email "${email}" khỏi danh sách nhận thông báo kiến nghị mới?`)) return;
    setIsUpdatingRecipients(true);
    try {
      const res = await removeNotificationRecipient(email);
      if (res.success) {
        setRecipients(res.recipients);
      }
      toast(res.message);
    } finally {
      setIsUpdatingRecipients(false);
    }
  };

  const handleSaveScriptUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackScriptUrl(scriptUrlInput);
    setShowScriptConfig(false);
    toast(
      scriptUrlInput.trim()
        ? 'Đã lưu đường dẫn Google Apps Script (Google Sheet + Drive)!'
        : 'Đã xóa đường dẫn Google Apps Script.'
    );
  };

  const handleStatusChange = async (id: string, status: 'da_tiep_nhan' | 'dang_xu_ly' | 'da_giai_quyet') => {
    setFeedbackList((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    await updateFeedbackStatusInSheet(id, status);
    toast('Đã cập nhật trạng thái xử lý ý kiến!');
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const totalImagesKB = images.reduce((sum, i) => sum + i.sizeKB, 0);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Header + Nút Quản trị viên */}
        <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="w-5 h-5 text-amber-600 shrink-0" />
              <h3 className="text-base font-black text-slate-900 uppercase">
                TIẾP NHẬN Ý KIẾN CỦA NHÂN DÂN
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Ban Thường trực Ủy ban MTTQ Việt Nam Phường Bình Tiên luôn trân trọng lắng nghe mọi tâm tư, nguyện vọng và kiến nghị của Nhân dân (hỗ trợ gửi chữ, ghi âm giọng nói và hình ảnh).
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openAdminAction('INBOX')}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors border border-slate-200"
              title="Chỉ dành cho người được phân quyền xem tổng hợp & nội dung kiến nghị"
            >
              <Lock className="w-3 h-3 text-amber-700" />
              <span>Quản trị</span>
            </button>
          </div>
        </div>

        {/* Màn hình gửi thành công */}
        {submitResult ? (
          <div className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h4 className="text-base font-bold text-slate-900">
              Cảm ơn Quý vị đã gửi ý kiến kiến nghị!
            </h4>
            <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
              {submitResult.message}
            </p>
            <p className="text-[11px] font-mono text-slate-500">
              Mã tiếp nhận: <strong>{submitResult.id}</strong>
            </p>
            <button
              type="button"
              onClick={() => setSubmitResult(null)}
              className="mt-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Gửi thêm ý kiến kiến nghị khác
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {/* 1. Họ tên & 2. Số điện thoại */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Họ và tên người gửi <span className="text-slate-400 font-normal">(Để trống nếu ẩn danh)</span>
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn An"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Số điện thoại <span className="text-slate-400 font-normal">(Để phản hồi kết quả)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ví dụ: 0908xxxxxx"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-mono"
                />
              </div>
            </div>

            {/* 3. Địa chỉ & 4. Khu phố (1 - 18) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa chỉ
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, hẻm, tên đường..."
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Hiện đang ở Khu phố <span className="text-red-500">*</span>
                </label>
                <select
                  value={khuPho}
                  onChange={(e) => setKhuPho(e.target.value)}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none bg-white font-semibold text-slate-800"
                >
                  {Array.from({ length: 18 }, (_, i) => `Khu phố ${i + 1}`).map((kp) => (
                    <option key={kp} value={kp}>
                      {kp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 5. Nội dung kiến nghị (Gõ chữ HOẶC Ghi âm giọng nói + Nói thành chữ) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-bold text-slate-700">
                  Nội dung kiến nghị <span className="text-red-500">*</span>{' '}
                  <span className="text-slate-400 font-normal">(Gõ chữ hoặc Ghi âm bên dưới)</span>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleSpeechToText}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-all cursor-pointer ${
                      isListeningSpeech
                        ? 'bg-sky-600 text-white border-sky-700 animate-pulse'
                        : 'bg-sky-50 hover:bg-sky-100 text-sky-800 border-sky-200'
                    }`}
                    title="Đọc tiếng Việt để tự điền chữ vào ô nội dung"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{isListeningSpeech ? 'Đang nghe...' : 'Nói thành chữ'}</span>
                  </button>

                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-all active:scale-95 cursor-pointer"
                      title="Ghi âm giọng nói kiến nghị (không cần gõ phím)"
                    >
                      <Mic className="w-3 h-3" />
                      <span>Ghi âm</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-lg text-[11px] font-bold flex items-center gap-1 animate-pulse cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Dừng ({formatTimer(recordSeconds)})</span>
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập nội dung kiến nghị của bạn (hoặc bấm nút 'Ghi âm' màu đỏ phía trên để nói trực tiếp mà không cần gõ phím)..."
                className="w-full px-3 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 outline-none leading-relaxed"
              />

              {/* Trạng thái đang ghi âm */}
              {isRecording && (
                <div className="flex items-center justify-between gap-2 p-2.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 font-semibold">
                  <span className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping" />
                    Đang ghi âm giọng nói... ({formatTimer(recordSeconds)} / 02:00)
                  </span>
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    Dừng ghi
                  </button>
                </div>
              )}

              {/* Thanh nghe lại đoạn ghi âm vừa thu */}
              {audioUrl && !isRecording && (
                <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="w-4 h-4 text-amber-700" />
                      <span>Đoạn ghi âm kiến nghị ({formatTimer(recordSeconds)})</span>
                    </span>
                    <button
                      type="button"
                      onClick={clearRecording}
                      className="text-red-600 hover:underline text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa ghi âm</span>
                    </button>
                  </div>
                  <audio controls src={audioUrl} className="w-full h-9" />
                </div>
              )}
            </div>

            {/* 6. Đính kèm hình ảnh (1 - 10 ảnh, tự nén nhẹ & lưu Google Drive) */}
            <div className="p-3.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-700 shrink-0" />
                  <span className="text-xs font-bold text-slate-800">
                    Hình ảnh liên quan ({images.length}/{MAX_IMAGES} ảnh)
                  </span>
                </div>
                {images.length > 0 && (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Đã nén gọn: ~{totalImagesKB} KB
                  </span>
                )}
              </div>

              <label className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold cursor-pointer shadow-2xs transition-colors">
                <ImageIcon className="w-4 h-4 text-amber-600" />
                <span>
                  {isCompressingImages
                    ? 'Đang nén hình ảnh...'
                    : images.length >= MAX_IMAGES
                    ? `Đã đủ ${MAX_IMAGES} ảnh`
                    : 'Chọn hoặc chụp ảnh (tối đa 10 ảnh)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={isCompressingImages || images.length >= MAX_IMAGES}
                  onChange={(e) => {
                    handleSelectImages(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              <p className="text-[11px] text-slate-500">
                Ảnh được tự động nén nhẹ trên máy trước khi tải lên Google Drive của Phường để gửi nhanh và không làm đầy dung lượng hệ thống.
              </p>

              {/* Lưới xem trước hình ảnh */}
              {images.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white aspect-square"
                    >
                      <img
                        src={img.previewUrl}
                        alt={img.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center shadow cursor-pointer"
                        title="Xóa ảnh này"
                      >
                        <X className="w-3 h-3" />
                      </button>
                      <span className="absolute bottom-0 inset-x-0 bg-slate-900/65 text-white text-[9px] text-center py-0.5 font-mono">
                        {img.sizeKB} KB
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Nút gửi ý kiến */}
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSubmitting || isRecording || isCompressingImages}
                className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider shadow-md flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Đang gửi ý kiến...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>GỬI Ý KIẾN ĐÓNG GÓP</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* MODAL CẤU HÌNH GOOGLE APPS SCRIPT (GOOGLE SHEET + GOOGLE DRIVE) */}
      {showScriptConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2.5">
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-700" />
                <span>Kết nối Google Sheet &amp; Google Drive</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowScriptConfig(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950 space-y-1.5 leading-relaxed">
              <p className="font-bold">Hướng dẫn kết nối 1 lần (~2 phút):</p>
              <ol className="list-decimal list-inside space-y-1 text-[11px]">
                <li>Mở Google Sheet của bạn → <strong>Tiện ích mở rộng → Apps Script</strong>.</li>
                <li>Dán toàn bộ code trong file <code className="font-mono bg-white px-1 rounded">apps-script/FeedbackSheetDrive.gs</code> và bấm Lưu.</li>
                <li>Bấm <strong>Triển khai → Tùy chọn triển khai mới → Ứng dụng web</strong> (Thực thi: <em>Tôi</em>, Quyền truy cập: <em>Bất kỳ ai</em>).</li>
                <li>Copy URL <code className="font-mono bg-white px-1 rounded">https://script.google.com/macros/s/.../exec</code> dán vào ô dưới đây (hoặc gắn vào biến <code className="font-mono bg-white px-1 rounded">VITE_FEEDBACK_SCRIPT_URL</code> trên Vercel).</li>
              </ol>
            </div>

            <form onSubmit={handleSaveScriptUrl} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  URL Google Apps Script Web App
                </label>
                <input
                  type="url"
                  value={scriptUrlInput}
                  onChange={(e) => setScriptUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowScriptConfig(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Lưu kết nối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL QUẢN TRỊ XEM TỔNG HỢP SỐ LIỆU, CHI TIẾT Ý KIẾN & QUẢN LÝ EMAIL NHẬN THÔNG BÁO */}
      {showAdminInbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs">
          <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-red-900 text-white px-4 py-3 flex items-center justify-between border-b-2 border-amber-400">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-300" />
                <h4 className="text-sm font-bold uppercase tracking-wide text-amber-100">
                  Quản trị Ý kiến Nhân dân ({feedbackStats.total})
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setScriptUrlInput(getFeedbackScriptUrl());
                    setShowScriptConfig(true);
                  }}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 cursor-pointer"
                  title="Cấu hình kết nối Google Sheet & Drive"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={loadInbox}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  title="Tải lại dữ liệu mới nhất"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingInbox ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAdminInbox(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2 Tab chuyển đổi: Tổng hợp & Ý kiến | Người nhận Email */}
            <div className="flex items-center gap-2 px-4 py-2 bg-white border-b border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setAdminTab('LIST')}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  adminTab === 'LIST'
                    ? 'bg-red-900 text-amber-200'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Tổng hợp &amp; Ý kiến ({feedbackStats.total})</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('RECIPIENTS')}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  adminTab === 'RECIPIENTS'
                    ? 'bg-red-900 text-amber-200'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email nhận thông báo ({recipients.length})</span>
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3.5 flex-1 bg-slate-50">
              {adminTab === 'RECIPIENTS' ? (
                <div className="space-y-3.5">
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-950 leading-relaxed">
                    <strong>Tự động gửi Email xem trước nội dung:</strong> Khi có người dân gửi kiến nghị mới, hệ thống tự gửi Email trình bày đầy đủ nội dung, SĐT, ảnh &amp; ghi âm tới tất cả các địa chỉ Email dưới đây.
                  </div>

                  <form onSubmit={handleAddRecipient} className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                    <p className="text-xs font-bold text-slate-800">Thêm người cùng nhận thông báo Email</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="email"
                        required
                        value={newRecEmail}
                        onChange={(e) => setNewRecEmail(e.target.value)}
                        placeholder="Nhập địa chỉ Gmail / Email..."
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-600 outline-none"
                      />
                      <input
                        type="text"
                        value={newRecName}
                        onChange={(e) => setNewRecName(e.target.value)}
                        placeholder="Họ tên / Chức vụ (VD: Phó Chủ tịch MTTQ)"
                        className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-600 outline-none"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isUpdatingRecipients}
                        className="px-4 py-1.5 bg-red-800 hover:bg-red-900 disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isUpdatingRecipients ? 'Đang lưu...' : 'Thêm người nhận'}</span>
                      </button>
                    </div>
                  </form>

                  <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                    {recipients.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        Chưa có danh sách Email (hãy cập nhật phiên bản Apps Script mới để bật tab <code className="font-mono">NGUOI_NHAN_THONG_BAO</code>).
                      </div>
                    ) : (
                      recipients.map((rec) => (
                        <div key={rec.email} className="p-3 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className={`font-bold truncate ${rec.active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                              {rec.email}
                            </p>
                            <p className="text-[11px] text-slate-500">{rec.name}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={isUpdatingRecipients}
                              onClick={() => handleToggleRecipient(rec)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                                rec.active
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-slate-100 hover:bg-slate-200 text-slate-500 border-slate-300'
                              }`}
                              title={rec.active ? 'Đang Bật — bấm để Tắt tạm thời' : 'Đang Tắt — bấm để Bật lại'}
                            >
                              {rec.active ? '● Bật' : '○ Tắt'}
                            </button>
                            <button
                              type="button"
                              disabled={isUpdatingRecipients}
                              onClick={() => handleRemoveRecipient(rec.email)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                              title="Xóa khỏi danh sách nhận thông báo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : isLoadingInbox ? (
                <div className="text-center py-10 text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-amber-600" />
                  Đang tải số liệu tổng hợp &amp; danh sách từ Google Sheet...
                </div>
              ) : (
                <>
                  {/* 1. BẢNG TỔNG HỢP SỐ LIỆU NHANH */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-slate-500">Tổng số</p>
                      <p className="text-lg font-black text-red-800">{feedbackStats.total}</p>
                    </div>
                    <div className="bg-amber-50 p-2.5 rounded-xl border border-amber-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-amber-800">Hôm nay</p>
                      <p className="text-lg font-black text-amber-900">{feedbackStats.todayCount}</p>
                    </div>
                    <div className="bg-rose-50 p-2.5 rounded-xl border border-rose-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-rose-700">Chờ xử lý</p>
                      <p className="text-lg font-black text-rose-800">{feedbackStats.pendingCount}</p>
                    </div>
                    <div className="bg-sky-50 p-2.5 rounded-xl border border-sky-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-sky-700">Đang xử lý</p>
                      <p className="text-lg font-black text-sky-800">{feedbackStats.processingCount}</p>
                    </div>
                    <div className="bg-emerald-50 p-2.5 rounded-xl border border-emerald-200 text-center col-span-2 sm:col-span-1">
                      <p className="text-[10px] font-bold uppercase text-emerald-700">Đã giải quyết</p>
                      <p className="text-lg font-black text-emerald-800">{feedbackStats.resolvedCount}</p>
                    </div>
                  </div>

                  {/* 2. TỔNG HỢP NHANH THEO NGÀY (BẤM VÀO NGÀY ĐỂ LỌC) */}
                  {feedbackStats.byDate.length > 0 && (
                    <div className="bg-white p-3 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-slate-700 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-red-700" />
                          Tổng hợp số lượng theo ngày
                        </span>
                        {filterDate !== 'ALL' && (
                          <button
                            type="button"
                            onClick={() => setFilterDate('ALL')}
                            className="text-[11px] font-bold text-red-700 hover:underline cursor-pointer"
                          >
                            Xem tất cả ngày
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {feedbackStats.byDate.map(([dStr, count]) => (
                          <button
                            key={dStr}
                            type="button"
                            onClick={() => setFilterDate((prev) => (prev === dStr ? 'ALL' : dStr))}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                              filterDate === dStr
                                ? 'bg-red-800 text-white border-red-900'
                                : 'bg-slate-50 hover:bg-red-50 text-slate-700 border-slate-200'
                            }`}
                          >
                            {dStr}: <span className={filterDate === dStr ? 'text-amber-300' : 'text-red-700'}>{count}</span> ý kiến
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. BỘ LỌC NHANH KHU PHỐ & TRẠNG THÁI */}
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={filterKhuPho}
                      onChange={(e) => setFilterKhuPho(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <option value="ALL">Tất cả Khu phố</option>
                      {Array.from({ length: 18 }, (_, i) => `Khu phố ${i + 1}`).map((kp) => (
                        <option key={kp} value={kp}>{kp}</option>
                      ))}
                    </select>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <option value="ALL">Tất cả trạng thái</option>
                      <option value="da_tiep_nhan">Đã tiếp nhận</option>
                      <option value="dang_xu_ly">Đang xử lý</option>
                      <option value="da_giai_quyet">Đã giải quyết</option>
                    </select>
                  </div>

                  {/* 4. DANH SÁCH Ý KIẾN CHI TIẾT */}
                  {filteredFeedbackList.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
                      Không có ý kiến nào phù hợp với bộ lọc hiện tại.
                    </div>
                  ) : (
                    filteredFeedbackList.map((item) => (
                      <div
                        key={item.id}
                        className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-red-700" />
                              {item.senderName}
                            </span>
                            <span className="px-2 py-0.5 bg-red-50 text-red-800 border border-red-200 rounded-md text-[10px] font-bold">
                              {item.khuPho}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">{item.createdAt}</span>
                        </div>

                        {(item.phone || item.address) && (
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                            {item.phone && (
                              <a href={`tel:${item.phone}`} className="flex items-center gap-1 font-bold text-emerald-700 hover:underline">
                                <Phone className="w-3 h-3" />
                                {item.phone}
                              </a>
                            )}
                            {item.address && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-red-600" />
                                {item.address}
                              </span>
                            )}
                          </div>
                        )}

                        <p className="text-slate-800 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed whitespace-pre-wrap">
                          {item.content}
                        </p>

                        {(item.audioUrl || (item.imageUrls && item.imageUrls.length > 0)) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {item.audioUrl && (
                              <a
                                href={item.audioUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-lg text-[11px] font-bold"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                                <span>Nghe ghi âm (Drive)</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            {item.imageUrls?.map((url, idx) => (
                              <a
                                key={idx}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg text-[11px] font-bold"
                              >
                                <ImageIcon className="w-3 h-3" />
                                <span>Ảnh {idx + 1}</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <span className="text-[10px] font-mono text-slate-400">Mã: {item.id}</span>
                          <select
                            value={item.status}
                            onChange={(e) => handleStatusChange(item.id, e.target.value as any)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            <option value="da_tiep_nhan">Đã tiếp nhận</option>
                            <option value="dang_xu_ly">Đang xử lý</option>
                            <option value="da_giai_quyet">Đã giải quyết</option>
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Popup xác thực Quản trị viên */}
      <AdminAuthGuardModal
        isOpen={isAdminAuthOpen}
        onClose={() => {
          setIsAdminAuthOpen(false);
          setPendingAdminPanel(null);
        }}
        onSuccess={handleAdminAuthSuccess}
        actionType="GENERAL"
        title="Xác thực Quản trị viên — Hộp thư Nhân dân"
      />
    </div>
  );
};
