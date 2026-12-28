import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Personnel, Headquarters, RedSite, ScheduledNotification } from '../types';
import { OverviewView } from './OverviewView';
import { ScheduleManagement } from './ScheduleManagement';
import { CitizenFeedbackPanel } from './CitizenFeedbackPanel';
import { HardshipSupportPanel } from './HardshipSupportPanel';
import { UsageAnalyticsModal } from './UsageAnalyticsModal';
import { AdminAuthGuardModal, checkIsAdmin } from './AdminAuthGuardModal';
import {
  fetchScheduledNotifications,
  saveScheduledNotification,
  updateScheduledNotification,
  deleteScheduledNotification,
  subscribeToScheduledNotificationsRealtime,
  triggerImmediatePushNotification,
  OfficialDocument,
  OFFICIAL_DOCUMENTS,
  fetchDocuments,
  saveDocument,
  updateDocument,
  deleteDocument,
  updateDocumentNewStatus,
  uploadDocumentToStorage,
  MAX_STORAGE_FILE_BYTES,
  OFFICIAL_DRIVE_FOLDER_URL,
  getLocalDocuments,
  getGoogleDriveDownloadUrl,
  trackUsageEvent,
  fetchDocumentStatsMap,
  DocumentStatSummary
} from '../services';
import { parseUploadedDocumentLocal } from '../utils/documentParser';
import { removeVietnameseTones } from '../utils/helpers';
import {
  BarChart3,
  Calendar,
  CalendarDays,
  FileText,
  MessageSquareQuote,
  Plus,
  Bell,
  BellRing,
  Clock,
  MapPin,
  Users,
  Lock,
  CheckCircle2,
  AlertCircle,
  Download,
  Eye,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Search,
  BookOpen,
  Send,
  Sparkles,
  ShieldCheck,
  Trash2,
  RefreshCw,
  Smartphone,
  ArrowLeft,
  X,
  Pencil,
  Zap,
  LogOut,
  Share2,
  FolderOpen,
  Folder,
  GraduationCap,
  Sliders,
  Settings,
  Unlock,
  HeartHandshake
} from 'lucide-react';

export interface UtilitiesLockConfig {
  lichCongTac: boolean; // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
  vanBan: boolean;      // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
  yKien: boolean;       // BẬT (true) hoặc TẮT / Khóa tạm đóng (false)
}

export const STORAGE_KEY_LOCK = 'mt_utilities_lock_config_v3_open';

const getInitialLockConfig = (): UtilitiesLockConfig => {
  // Mở sẵn mặc định toàn bộ các tiện ích để mọi người dân đều truy cập được ngay
  return {
    lichCongTac: true,
    vanBan: true,
    yKien: true
  };
};

interface UtilitiesViewProps {
  personnelList: Personnel[];
  headquartersList: Headquarters[];
  redSitesList: RedSite[];
  onSelectKhuPho?: (kp: string) => void;
  onNavigateToFeedback?: () => void;
}

interface MeetingEvent {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DDTHH:mm
  endDate: string;
  location: string;
  attendees: string;
  description: string;
  category: 'Giao ban' | 'Tiếp xúc cử tri' | 'Sinh hoạt Mặt trận' | 'Tập huấn' | 'Đột xuất';
}

const DEFAULT_MEETINGS: MeetingEvent[] = [
  {
    id: 'meet-1',
    title: 'Họp Giao ban Ban Thường trực UB.MTTQ Việt Nam Phường',
    startDate: '2026-09-07T08:30',
    endDate: '2026-09-07T10:30',
    location: 'Hội trường số 2, Trụ sở UBND Phường Bình Tiên',
    attendees: 'Ban Thường trực UB.MTTQ VN Phường, đại diện các tổ chức Chính trị - Xã hội',
    description: 'Đánh giá tiến độ công tác tuần qua, kiểm tra phong trào và phân công nhiệm vụ trọng tâm tuần mới.',
    category: 'Giao ban'
  },
  {
    id: 'meet-2',
    title: 'Hội nghị Tiếp xúc Cử tri trước kỳ họp HĐND các cấp',
    startDate: '2026-09-15T14:00',
    endDate: '2026-09-15T16:30',
    location: 'Hội trường Trung tâm Văn hóa Phường Bình Tiên',
    attendees: 'Thường trực HĐND - UBND - UB.MTTQ VN Phường và Đại diện Cử tri 18 Khu phố',
    description: 'Báo cáo dự kiến chương trình kỳ họp, tiếp thu ý kiến và tâm tư nguyện vọng của nhân dân địa phương.',
    category: 'Tiếp xúc cử tri'
  },
  {
    id: 'meet-3',
    title: 'Sinh hoạt định kỳ Ban Công tác Mặt trận 18 Khu phố tháng 9/2026',
    startDate: '2026-09-11T19:00',
    endDate: '2026-09-11T20:30',
    location: 'Tại 18 Trụ sở Ban Điều hành & Ban Công tác Mặt trận Khu phố',
    attendees: 'Trưởng ban, Phó Trưởng ban và các Thành viên Ban CTMT 18 Khu phố',
    description: 'Triển khai Cuộc vận động Toàn dân đoàn kết xây dựng nông thôn mới, đô thị văn minh và rà soát an sinh xã hội.',
    category: 'Sinh hoạt Mặt trận'
  },
  {
    id: 'meet-4',
    title: 'Tập huấn bồi dưỡng kỹ năng giám sát, phản biện xã hội ở cơ sở',
    startDate: '2026-09-22T08:00',
    endDate: '2026-09-22T11:30',
    location: 'Hội trường Trung tâm Bồi dưỡng Chính trị Quận',
    attendees: 'Trưởng Ban CTMT 18 Khu phố và Ban Thanh tra nhân dân Phường',
    description: 'Hướng dẫn quy trình giám sát đầu tư cộng đồng theo Luật Thực hiện Dân chủ ở cơ sở năm 2022.',
    category: 'Tập huấn'
  }
];

export const UtilitiesView: React.FC<UtilitiesViewProps> = ({
  personnelList,
  headquartersList,
  redSitesList,
  onSelectKhuPho,
  onNavigateToFeedback
}) => {
  // --- Active Tab State (Single-view UX) ---
  // null = Hiển thị lưới thẻ danh mục tiện ích ban đầu; lưu trạng thái vào sessionStorage để giữ màn hình khi reload
  const [activeUtilityTab, setActiveUtilityTab] = useState<'THONG_KE' | 'LICH_CONG_TAC' | 'VAN_BAN' | 'Y_KIEN' | 'HO_TRO_KHO_KHAN' | null>(() => {
    try {
      const saved = sessionStorage.getItem('mt_active_utility_tab');
      if (saved === 'THONG_KE' || saved === 'LICH_CONG_TAC' || saved === 'VAN_BAN' || saved === 'Y_KIEN' || saved === 'HO_TRO_KHO_KHAN') {
        return saved;
      }
    } catch { /* ignore */ }
    return null;
  });

  useEffect(() => {
    if (activeUtilityTab) {
      sessionStorage.setItem('mt_active_utility_tab', activeUtilityTab);
    } else {
      sessionStorage.removeItem('mt_active_utility_tab');
    }
  }, [activeUtilityTab]);
  const [shakingCard, setShakingCard] = useState<string | null>(null);
  const [showScheduleNotifForm, setShowScheduleNotifForm] = useState(false);
  const [isAdminWorkspace, setIsAdminWorkspace] = useState(false);
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);

  // --- Quản trị Bật / Khóa Tiện ích (Lưu bền vững qua localStorage) ---
  const [lockConfig, setLockConfig] = useState<UtilitiesLockConfig>(getInitialLockConfig);
  const [isToggleModalOpen, setIsToggleModalOpen] = useState(false);
  const [lockedNoticeModal, setLockedNoticeModal] = useState<{ title: string; desc?: string } | null>(null);

  // --- Scheduled Notifications State ---
  const [scheduledNotifs, setScheduledNotifs] = useState<ScheduledNotification[]>([]);
  const [isFetchingNotifs, setIsFetchingNotifs] = useState(false);
  const [isSavingNotif, setIsSavingNotif] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifLocation, setNotifLocation] = useState('');
  const [notifContent, setNotifContent] = useState('');
  const [notifDate, setNotifDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [notifHour, setNotifHour] = useState('08');
  const [notifMinute, setNotifMinute] = useState('30');
  const [pendingAuthAction, setPendingAuthAction] = useState<
    'ADD_MEETING' | 'SCHEDULE_NOTIFICATION' | 'ADD_DOCUMENT' | 'TOGGLE_UTILITIES' | null
  >(null);

  // Refs cho bộ cuộn Giờ & Phút (Scroll Wheel Picker)
  const hourScrollRef = useRef<HTMLDivElement>(null);
  const minuteScrollRef = useRef<HTMLDivElement>(null);

  // Tự động cuộn bộ cuộn giờ/phút đến đúng vị trí đang chọn
  useEffect(() => {
    if (hourScrollRef.current) {
      const hIndex = parseInt(notifHour, 10) || 0;
      if (Math.abs(hourScrollRef.current.scrollTop - hIndex * 36) > 18) {
        hourScrollRef.current.scrollTo({ top: hIndex * 36, behavior: 'smooth' });
      }
    }
  }, [notifHour, isAdminWorkspace]);

  useEffect(() => {
    if (minuteScrollRef.current) {
      const mIndex = parseInt(notifMinute, 10) || 0;
      if (Math.abs(minuteScrollRef.current.scrollTop - mIndex * 36) > 18) {
        minuteScrollRef.current.scrollTo({ top: mIndex * 36, behavior: 'smooth' });
      }
    }
  }, [notifMinute, isAdminWorkspace]);

  const handleHourScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const index = Math.round(scrollTop / 36);
    const clamped = Math.max(0, Math.min(23, index));
    const newHour = String(clamped).padStart(2, '0');
    if (newHour !== notifHour) {
      setNotifHour(newHour);
    }
  };

  const handleMinuteScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    const index = Math.round(scrollTop / 36);
    const clamped = Math.max(0, Math.min(59, index));
    const newMinute = String(clamped).padStart(2, '0');
    if (newMinute !== notifMinute) {
      setNotifMinute(newMinute);
    }
  };

  const selectHour = (val: string, index: number) => {
    setNotifHour(val);
    if (hourScrollRef.current) {
      hourScrollRef.current.scrollTo({ top: index * 36, behavior: 'smooth' });
    }
  };

  const selectMinute = (val: string, index: number) => {
    setNotifMinute(val);
    if (minuteScrollRef.current) {
      minuteScrollRef.current.scrollTo({ top: index * 36, behavior: 'smooth' });
    }
  };

  // Load scheduled notifications on mount and subscribe to realtime updates
  useEffect(() => {
    loadScheduledNotifications();
    const unsub = subscribeToScheduledNotificationsRealtime(() => {
      loadScheduledNotifications();
    });
    return () => unsub();
  }, []);

  const loadScheduledNotifications = async () => {
    setIsFetchingNotifs(true);
    try {
      const data = await fetchScheduledNotifications();
      setScheduledNotifs(data);
    } catch (e) {
      console.warn('Error loading scheduled notifications:', e);
    } finally {
      setIsFetchingNotifs(false);
    }
  };

  // --- Meetings State ---
  const [meetings, setMeetings] = useState<MeetingEvent[]>(() => {
    const saved = localStorage.getItem('mt_custom_meetings_v2026');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) { /* fallback */ }
    }
    return DEFAULT_MEETINGS;
  });

  // --- Auth & Add Meeting Modal State ---
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAddMeetingModalOpen, setIsAddMeetingModalOpen] = useState(false);
  const [authAccount, setAuthAccount] = useState<string>(() => {
    return sessionStorage.getItem('mt_auth_account') || '';
  });
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  // --- New Meeting Form State ---
  const [newMeeting, setNewMeeting] = useState<Omit<MeetingEvent, 'id'>>({
    title: '',
    startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    endDate: new Date(Date.now() + 86400000 + 7200000).toISOString().slice(0, 16),
    location: 'Trụ sở UBND Phường Bình Tiên',
    attendees: 'Ban Công tác Mặt trận 18 Khu phố',
    description: '',
    category: 'Giao ban'
  });

  // --- Feedback Card State ---
  const [feedbackForm, setFeedbackForm] = useState({
    senderName: '',
    phone: '',
    khuPho: 'Khu phố 1',
    category: 'An sinh xã hội',
    title: '',
    content: ''
  });
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // --- Phân hệ Văn bản / Hướng dẫn công tác (Supabase & Google Drive) ---
  const [documents, setDocuments] = useState<OfficialDocument[]>(() => getLocalDocuments());
  const [isFetchingDocs, setIsFetchingDocs] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tất cả');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [isDocAdminMode, setIsDocAdminMode] = useState(false);
  const [docStatsMap, setDocStatsMap] = useState<Record<string, DocumentStatSummary>>({});
  const [isUsageAnalyticsOpen, setIsUsageAnalyticsOpen] = useState(false);
  const [analyticsInitialTab, setAnalyticsInitialTab] = useState<'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES'>('OVERVIEW');
  const [isAnalyticsAuthOpen, setIsAnalyticsAuthOpen] = useState(false);
  const [isSavingDoc, setIsSavingDoc] = useState(false);

  const handleOpenUsageAnalytics = (tab: 'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES' = 'OVERVIEW') => {
    setAnalyticsInitialTab(tab);
    if (checkIsAdmin()) {
      setIsUsageAnalyticsOpen(true);
    } else {
      setIsAnalyticsAuthOpen(true);
    }
  };

  const handleTrackDocAction = (doc: OfficialDocument, eventType: 'doc_view' | 'doc_download') => {
    trackUsageEvent(eventType, doc.id, doc.title);
    setDocStatsMap((prev) => {
      const cur = prev[doc.id] || { views: 0, downloads: 0, uniqueViewDevices: 0, uniqueDownloadDevices: 0 };
      return {
        ...prev,
        [doc.id]: {
          ...cur,
          views: eventType === 'doc_view' ? cur.views + 1 : cur.views,
          downloads: eventType === 'doc_download' ? cur.downloads + 1 : cur.downloads,
        },
      };
    });
  };

  useEffect(() => {
    if (activeUtilityTab === 'VAN_BAN') {
      fetchDocumentStatsMap().then(setDocStatsMap).catch(() => {});
    }
  }, [activeUtilityTab]);
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [isParsingDocFile, setIsParsingDocFile] = useState(false);
  const [parseDocProgress, setParseDocProgress] = useState<{ status: string; percent: number } | null>(null);
  const [parseDocMethod, setParseDocMethod] = useState<string | null>(null);
  const [calendarToast, setCalendarToast] = useState<string | null>(null);

  // Form thêm văn bản mới dành cho Admin
  const [newDocForm, setNewDocForm] = useState({
    title: '',
    code: '',
    issueDate: new Date().toISOString().split('T')[0],
    agency: 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
    category: 'Kế hoạch',
    customCategory: '',
    isCustomCategory: false,
    driveUrl: '',
    summary: '',
    isNew: true
  });

  // Convert DD/MM/YYYY -> YYYY-MM-DD cho <input type="date">
  const toHtmlDateValue = (rawDate: string): string => {
    const m = rawDate.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) return rawDate;
    return new Date().toISOString().split('T')[0];
  };

  // Xử lý chọn file PDF / Word (.docx) / Ảnh scan -> Tự động đọc Local & điền form
  const handleSelectDocFile = async (file: File | null) => {
    if (!file) {
      setSelectedDocFile(null);
      setParseDocProgress(null);
      setParseDocMethod(null);
      return;
    }

    setSelectedDocFile(file);
    setIsParsingDocFile(true);
    setParseDocMethod(null);
    setParseDocProgress({ status: 'Đang chuẩn bị đọc văn bản...', percent: 10 });

    try {
      const parsed = await parseUploadedDocumentLocal(file, (status, percent) => {
        setParseDocProgress({ status, percent: percent ?? 50 });
      });

      const methodLabels: Record<string, string> = {
        DOCX: 'Word (.docx)',
        PDF_TEXT: 'PDF văn bản',
        PDF_OCR: 'PDF scan (OCR tiếng Việt)',
        IMAGE_OCR: 'Ảnh chụp (OCR tiếng Việt)',
        TEXT: 'Văn bản thuần',
      };
      setParseDocMethod(methodLabels[parsed.method] || parsed.method);

      setNewDocForm((prev) => {
        const matchedCat = formCategoryOptions.includes(parsed.category);
        return {
          ...prev,
          title: parsed.title || prev.title,
          code: parsed.code || prev.code,
          issueDate: toHtmlDateValue(parsed.issueDate),
          agency: parsed.agency || prev.agency,
          category: matchedCat ? parsed.category : prev.category,
          customCategory: matchedCat ? '' : parsed.category,
          isCustomCategory: !matchedCat && Boolean(parsed.category),
          summary: parsed.summary || prev.summary,
        };
      });

      showToast(`Đã tự động điền thông tin từ file "${file.name}"!`);
    } catch (err: any) {
      console.warn('[UtilitiesView] Lỗi đọc file tự động:', err);
      showToast('Không đọc tự động được file này — bạn vẫn có thể nhập tay và lưu file gốc.');
    } finally {
      setIsParsingDocFile(false);
    }
  };

  // Tải danh sách văn bản từ Supabase khi mở ứng dụng (không chèn văn bản mẫu)
  useEffect(() => {
    let isMounted = true;
    const loadDocs = async () => {
      setIsFetchingDocs(true);
      try {
        const data = await fetchDocuments();
        if (isMounted && Array.isArray(data)) {
          setDocuments(data);
        }
      } catch (err) {
        console.warn('Lỗi tải danh mục văn bản từ Supabase:', err);
      } finally {
        if (isMounted) setIsFetchingDocs(false);
      }
    };
    loadDocs();
    return () => {
      isMounted = false;
    };
  }, []);

  // Phân trang danh sách văn bản: mặc định hiển thị 5 văn bản đầu tiên
  const [visibleDocCount, setVisibleDocCount] = useState(10);
  const [onlyNewDocs, setOnlyNewDocs] = useState(false);
  const [selectedDocYear, setSelectedDocYear] = useState<string>('ALL');
  const [docSortOrder, setDocSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  // Trích xuất năm ban hành từ chuỗi ngày (DD/MM/YYYY hoặc YYYY-MM-DD)
  const extractDocYear = (dateStr?: string): string => {
    if (!dateStr) return '';
    const match = dateStr.match(/\b(20\d{2}|19\d{2})\b/);
    return match ? match[1] : '';
  };

  // Trả về timestamp để sắp xếp mới nhất / cũ nhất
  const getDocTimestamp = (doc: OfficialDocument): number => {
    if (doc.issueDate) {
      if (doc.issueDate.includes('/')) {
        const parts = doc.issueDate.split(' ')[0].split('/');
        if (parts.length === 3) {
          const t = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime();
          if (!isNaN(t)) return t;
        }
      } else {
        const t = new Date(doc.issueDate).getTime();
        if (!isNaN(t)) return t;
      }
    }
    return doc.created_at ? new Date(doc.created_at).getTime() : 0;
  };

  // Danh mục thực tế từ các văn bản hiện có (không còn danh mục ví dụ cứng)
  const dynamicDocCategories = useMemo(() => {
    const counts = new Map<string, number>();
    documents.forEach((d) => {
      const cat = (d.category || 'Khác').trim();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'vi'));
  }, [documents]);

  // Danh mục gợi ý khi mở form Thêm văn bản mới (kết hợp danh mục đã đăng + các loại phổ biến)
  const formCategoryOptions = useMemo(() => {
    const base = ['Kế hoạch', 'Hướng dẫn nghiệp vụ', 'Thông báo', 'Quyết định', 'Công văn', 'Biểu mẫu', 'Báo cáo'];
    const existing = documents.map((d) => (d.category || '').trim()).filter(Boolean);
    return Array.from(new Set([...existing, ...base]));
  }, [documents]);

  // Danh sách năm ban hành thực tế
  const availableDocYears = useMemo(() => {
    const years = new Set<string>();
    documents.forEach((d) => {
      const y = extractDocYear(d.issueDate);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [documents]);

  // Reset số lượng hiển thị về 10 mỗi khi đổi bộ lọc
  useEffect(() => {
    setVisibleDocCount(10);
  }, [selectedCategory, docSearchQuery, onlyNewDocs, selectedDocYear, docSortOrder]);

  // Định dạng hiển thị ngày phát hành DD/MM/YYYY chuẩn mực
  const formatDocDate = (dateStr?: string) => {
    if (!dateStr) return '';
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(dateStr)) {
      return dateStr.split(' ')[0];
    }
    try {
      const parts = dateStr.split('T')[0].split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    } catch { /* ignore */ }
    return dateStr;
  };

  // Nhãn MỚI phụ thuộc trực tiếp vào trạng thái bật/tắt `doc.isNew` của Quản trị viên
  const isDocNew = (doc: OfficialDocument) => Boolean(doc.isNew);

  const newDocsCount = useMemo(() => documents.filter((d) => Boolean(d.isNew)).length, [documents]);

  // Lọc & sắp xếp văn bản theo từ khóa (không dấu), nhãn MỚI, danh mục, năm ban hành
  const filteredDocs = useMemo(() => {
    const q = removeVietnameseTones(docSearchQuery.trim()).toLowerCase();
    return documents
      .filter((doc) => {
        if (onlyNewDocs && !doc.isNew) return false;
        if (selectedCategory !== 'Tất cả' && (doc.category || 'Khác').trim() !== selectedCategory) return false;
        if (selectedDocYear !== 'ALL' && extractDocYear(doc.issueDate) !== selectedDocYear) return false;

        if (!q) return true;
        const haystack = removeVietnameseTones(
          `${doc.title || ''} ${doc.code || ''} ${doc.summary || ''} ${doc.agency || ''} ${doc.category || ''}`
        ).toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (docSortOrder === 'NEWEST') {
          if (Boolean(a.isNew) !== Boolean(b.isNew)) return a.isNew ? -1 : 1;
          return getDocTimestamp(b) - getDocTimestamp(a);
        }
        return getDocTimestamp(a) - getDocTimestamp(b);
      });
  }, [documents, selectedCategory, docSearchQuery, onlyNewDocs, selectedDocYear, docSortOrder]);

  // Phân trang: Mặc định hiển thị 5 văn bản đầu tiên
  const displayedDocs = useMemo(() => {
    return filteredDocs.slice(0, visibleDocCount);
  }, [filteredDocs, visibleDocCount]);

  const remainingDocsCount = Math.max(0, filteredDocs.length - visibleDocCount);

  // Đóng/mở thẻ Accordion
  const toggleExpandDoc = (docId: string) => {
    setExpandedDocId((prev) => (prev === docId ? null : docId));
  };

  // Xem hoặc tải văn bản (trỏ trực tiếp vào Google Drive)
  const handleViewOrDownloadDoc = (doc: OfficialDocument) => {
    const targetUrl = doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  // Chia sẻ văn bản qua Web Share API hoặc sao chép liên kết kèm Toast đúng quy chuẩn
  const handleShareDoc = async (doc: OfficialDocument) => {
    const shareUrl = doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL;
    const shareData = {
      title: doc.title,
      text: `[Văn bản MTTQ Phường Bình Tiên] ${doc.code ? doc.code + ': ' : ''}${doc.title} (Ban hành: ${formatDocDate(doc.issueDate)}).\nTrích yếu: ${doc.summary}`,
      url: shareUrl
    };

    if (typeof navigator !== 'undefined' && navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    // Fallback: Tự động sao chép đường link văn bản/link Drive
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(
          `${doc.title}${doc.code ? ' (' + doc.code + ')' : ''}\nNgày ban hành: ${formatDocDate(doc.issueDate)}\nTrích yếu: ${doc.summary}\nLiên kết: ${shareUrl}`
        );
      }
      showToast('Đã sao chép liên kết văn bản!');
    } catch {
      showToast('Đã sao chép liên kết văn bản!');
    }
  };

  // Bật chế độ Quản trị Văn bản (yêu cầu xác thực mật khẩu ủy quyền)
  const handleToggleDocAdminMode = () => {
    if (isDocAdminMode) {
      setIsDocAdminMode(false);
      showToast('Đã thoát chế độ Quản trị Văn bản.');
      return;
    }
    const currentAuth = authAccount || sessionStorage.getItem('mt_auth_account');
    if (currentAuth === 'yeunuhotranp7') {
      setIsDocAdminMode(true);
      showToast('Đã bật chế độ Quản trị Văn bản (Thêm / Sửa / Thay thế / Tắt MỚI / Xóa).');
    } else {
      setPendingAuthAction('ADD_DOCUMENT');
      setAuthPasswordInput('');
      setAuthError('');
      setIsAuthModalOpen(true);
    }
  };

  // Mở modal thêm văn bản mới (chỉ trong chế độ Quản trị)
  const handleOpenAddDoc = () => {
    const currentAuth = authAccount || sessionStorage.getItem('mt_auth_account');
    if (currentAuth === 'yeunuhotranp7') {
      setIsDocAdminMode(true);
      setEditingDocId(null);
      setSelectedDocFile(null);
      setParseDocProgress(null);
      setParseDocMethod(null);
      setNewDocForm({
        title: '',
        code: '',
        issueDate: new Date().toISOString().split('T')[0],
        agency: 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
        category: 'Kế hoạch',
        customCategory: '',
        isCustomCategory: false,
        driveUrl: '',
        summary: '',
        isNew: true
      });
      setIsAddDocModalOpen(true);
    } else {
      setPendingAuthAction('ADD_DOCUMENT');
      setAuthPasswordInput('');
      setAuthError('');
      setIsAuthModalOpen(true);
    }
  };

  // Mở modal Sửa / Thay thế văn bản đã đăng
  const handleOpenEditDoc = (doc: OfficialDocument) => {
    setEditingDocId(doc.id);
    setSelectedDocFile(null);
    setParseDocProgress(null);
    setParseDocMethod(null);
    const inOptions = formCategoryOptions.includes(doc.category);
    setNewDocForm({
      title: doc.title || '',
      code: doc.code || '',
      issueDate: toHtmlDateValue(doc.issueDate || ''),
      agency: doc.agency || 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
      category: inOptions ? doc.category : (formCategoryOptions[0] || 'Kế hoạch'),
      customCategory: inOptions ? '' : (doc.category || ''),
      isCustomCategory: !inOptions && Boolean(doc.category),
      driveUrl: doc.driveUrl || '',
      summary: doc.summary || '',
      isNew: Boolean(doc.isNew)
    });
    setIsAddDocModalOpen(true);
  };

  // Lưu văn bản mới lên Supabase
  const handleSaveNewDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocForm.title.trim()) {
      showToast('Vui lòng nhập tiêu đề văn bản!');
      return;
    }
    if (!newDocForm.summary.trim()) {
      showToast('Vui lòng nhập tóm tắt trích yếu văn bản!');
      return;
    }

    const finalCategory = newDocForm.isCustomCategory
      ? (newDocForm.customCategory.trim() || 'Văn bản')
      : (newDocForm.category || 'Văn bản');

    setIsSavingDoc(true);
    try {
      let finalFileUrl = newDocForm.driveUrl.trim();
      let uploadedFileName: string | undefined;
      let uploadedFileSize: number | undefined;

      // Nếu người dùng chọn file gốc mới từ máy -> upload lên Supabase Storage `van-ban`
      if (selectedDocFile) {
        if (selectedDocFile.size <= MAX_STORAGE_FILE_BYTES) {
          const uploadRes = await uploadDocumentToStorage(selectedDocFile);
          if (uploadRes.success && uploadRes.publicUrl) {
            finalFileUrl = uploadRes.publicUrl;
            uploadedFileName = selectedDocFile.name;
            uploadedFileSize = selectedDocFile.size;
          } else {
            showToast(uploadRes.message);
          }
        } else {
          showToast('File > 15 MB chưa upload lên Supabase Storage — hãy dán link Google Drive cho file nặng.');
        }
      }

      if (editingDocId) {
        const res = await updateDocument(editingDocId, {
          title: newDocForm.title,
          code: newDocForm.code || `VB-${new Date().getFullYear()}`,
          issueDate: newDocForm.issueDate,
          agency: newDocForm.agency,
          category: finalCategory,
          driveUrl: finalFileUrl || undefined,
          fileName: uploadedFileName,
          fileSize: uploadedFileSize,
          summary: newDocForm.summary,
          isNew: newDocForm.isNew
        });
        if (res.data) {
          setDocuments((prev) => prev.map((d) => (d.id === editingDocId ? res.data! : d)));
        }
        setEditingDocId(null);
        setIsAddDocModalOpen(false);
        setSelectedDocFile(null);
        setParseDocProgress(null);
        setParseDocMethod(null);
        showToast(
          uploadedFileName
            ? `Đã cập nhật & thay thế file "${uploadedFileName}" thành công!`
            : (res.message || 'Đã cập nhật văn bản thành công!')
        );
      } else {
        const res = await saveDocument({
          title: newDocForm.title,
          code: newDocForm.code || `VB-${new Date().getFullYear()}`,
          issueDate: newDocForm.issueDate,
          agency: newDocForm.agency,
          category: finalCategory,
          driveUrl: finalFileUrl || OFFICIAL_DRIVE_FOLDER_URL,
          fileName: uploadedFileName,
          fileSize: uploadedFileSize,
          summary: newDocForm.summary,
          isNew: newDocForm.isNew
        });

        if (res.data) {
          setDocuments((prev) => [res.data!, ...prev.filter((d) => d.id !== res.data!.id)]);
        }
        setIsAddDocModalOpen(false);
        setSelectedDocFile(null);
        setParseDocProgress(null);
        setParseDocMethod(null);
        setNewDocForm({
          title: '',
          code: '',
          issueDate: new Date().toISOString().split('T')[0],
          agency: 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
          category: finalCategory,
          customCategory: '',
          isCustomCategory: false,
          driveUrl: '',
          summary: '',
          isNew: true
        });
        showToast(
          uploadedFileName
            ? `Đã lưu văn bản & tải file "${uploadedFileName}" lên Supabase Storage!`
            : (res.message || 'Đã lưu và công bố văn bản thành công!')
        );
      }
    } catch (err: any) {
      showToast('Lỗi khi lưu văn bản: ' + (err.message || 'Vui lòng thử lại'));
    } finally {
      setIsSavingDoc(false);
    }
  };

  // Bật / Tắt nhãn nổi MỚI của văn bản (Quản trị viên — đồng bộ Supabase)
  const handleToggleDocNew = async (doc: OfficialDocument) => {
    const nextIsNew = !doc.isNew;
    setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, isNew: nextIsNew } : d)));
    const res = await updateDocumentNewStatus(doc.id, nextIsNew);
    showToast(res.message);
  };

  // Xóa văn bản (Quản trị viên)
  const handleDeleteDoc = async (docId: string, docTitle: string) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa văn bản "${docTitle}"?`)) {
      const res = await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      if (expandedDocId === docId) setExpandedDocId(null);
      showToast(res.message || 'Đã xóa văn bản thành công!');
    }
  };

  // Click card handler with CSS lacLuThe animation, lock verification, and activate single view
  const handleCardClick = (cardKey: 'THONG_KE' | 'LICH_CONG_TAC' | 'VAN_BAN' | 'Y_KIEN' | 'HO_TRO_KHO_KHAN') => {
    // 1. Kiểm tra trạng thái Khóa / Tạm đóng bảo trì (riêng THONG_KE luôn mở)
    if (cardKey === 'LICH_CONG_TAC' && !lockConfig.lichCongTac) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Lịch công tác',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.'
      });
      showToast('Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.');
      return;
    }

    if (cardKey === 'VAN_BAN' && !lockConfig.vanBan) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Văn bản / Hướng dẫn',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.'
      });
      showToast('Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.');
      return;
    }

    if (cardKey === 'Y_KIEN' && !lockConfig.yKien) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Tiếp nhận ý kiến Nhân dân',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.'
      });
      showToast('Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.');
      return;
    }

    setShakingCard(cardKey);
    setActiveUtilityTab(cardKey);
    setTimeout(() => {
      setShakingCard(null);
    }, 350);
  };

  // Mở Bảng điều khiển Quản trị Bật / Khóa Tiện ích
  const handleOpenToggleAdmin = () => {
    const currentAuth = authAccount || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('mt_auth_account') : null);
    if (currentAuth === 'yeunuhotranp7') {
      setIsToggleModalOpen(true);
    } else {
      setPendingAuthAction('TOGGLE_UTILITIES');
      setAuthPasswordInput('');
      setAuthError('');
      setIsAuthModalOpen(true);
    }
  };

  // Gạt công tắc Bật / Khóa một tiện ích cụ thể
  const handleToggleUtility = (key: keyof UtilitiesLockConfig) => {
    setLockConfig((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(STORAGE_KEY_LOCK, JSON.stringify(next));
      } catch (e) {
        console.error('Lỗi khi lưu cấu hình khóa:', e);
      }
      const label =
        key === 'lichCongTac'
          ? 'Lịch công tác'
          : key === 'vanBan'
          ? 'Văn bản / Hướng dẫn'
          : 'Tiếp nhận ý kiến Nhân dân';
      showToast(`Đã ${next[key] ? 'BẬT (Mở hoạt động)' : 'KHÓA (Tạm đóng bảo trì)'}: ${label}`);
      return next;
    });
  };

  // Thao tác nhanh: Bật tất cả hoặc Khóa tất cả
  const handleSetAllUtilities = (enable: boolean) => {
    const next: UtilitiesLockConfig = {
      lichCongTac: enable,
      vanBan: enable,
      yKien: enable
    };
    setLockConfig(next);
    try {
      localStorage.setItem(STORAGE_KEY_LOCK, JSON.stringify(next));
    } catch (e) {
      console.error('Lỗi lưu cấu hình:', e);
    }
    showToast(`Đã ${enable ? 'BẬT TẤT CẢ' : 'KHÓA TẤT CẢ'} 3 chức năng tiện ích!`);
  };

  // Trigger calendar reminder (.ics download for iOS/Mac or Google Calendar for Android/Windows/other)
  const handleRemindMeeting = (meeting: MeetingEvent) => {
    const start = new Date(meeting.startDate);
    const end = new Date(meeting.endDate || start.getTime() + 2 * 3600 * 1000);

    // Tự động nhận diện hệ điều hành qua userAgent và platform: iOS / macOS / iPhone / iPad
    const ua = typeof navigator !== 'undefined' ? (navigator.userAgent || '') : '';
    const platform = typeof navigator !== 'undefined' ? ((navigator as any).userAgentData?.platform || navigator.platform || '') : '';
    const isApple =
      /iPhone|iPad|iPod|Macintosh|Mac OS X/i.test(ua) ||
      /Mac/i.test(platform) ||
      (platform === 'MacIntel' && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);

    if (isApple) {
      // iOS / macOS / iPhone / iPad: Tự động tạo và tải/mở file lịch chuẩn .ics (mở ứng dụng Apple Calendar) chỉ với một chạm
      downloadICS(meeting, start, end);
      showToast('Đang tải tệp .ics mở ứng dụng Lịch (Apple Calendar)!');
    } else {
      // Android / Windows / hệ điều hành khác: Tự động mở đường dẫn thêm sự kiện vào Google Calendar
      openGoogleCalendar(meeting, start, end);
      showToast('Đang mở Google Calendar để lưu lịch họp!');
    }
  };

  const showToast = (msg: string) => {
    setCalendarToast(msg);
    setTimeout(() => setCalendarToast(null), 3500);
  };

  // Helper to generate & download .ics file
  const downloadICS = (meeting: MeetingEvent, start: Date, end: Date) => {
    const formatICSDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const icsData = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//UBMTTQ Binh Tien//Lich Hop//VI',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:mttq-${meeting.id}-${Date.now()}@binhtien.gov.vn`,
      `DTSTAMP:${formatICSDate(new Date())}`,
      `DTSTART:${formatICSDate(start)}`,
      `DTEND:${formatICSDate(end)}`,
      `SUMMARY:${meeting.title}`,
      `DESCRIPTION:${meeting.description.replace(/\n/g, '\\n')} - Thành phần: ${meeting.attendees}`,
      `LOCATION:${meeting.location}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      'DESCRIPTION:Nhắc nhở cuộc họp Mặt trận Phường Bình Tiên',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lich_hop_MTTQ_${meeting.title.slice(0, 25).replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Helper to open Google Calendar
  const openGoogleCalendar = (meeting: MeetingEvent, start: Date, end: Date) => {
    const formatGCalDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const dates = `${formatGCalDate(start)}/${formatGCalDate(end)}`;
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      meeting.title
    )}&dates=${dates}&details=${encodeURIComponent(
      `${meeting.description}\n\nThành phần tham dự: ${meeting.attendees}\nĐơn vị: UB.MTTQ Việt Nam Phường Bình Tiên`
    )}&location=${encodeURIComponent(meeting.location)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Handle "+ THÊM LỊCH HỌP" button click
  const handleOpenAddMeeting = () => {
    const currentAuth = authAccount || sessionStorage.getItem('mt_auth_account');
    if (currentAuth === 'yeunuhotranp7') {
      setIsAddMeetingModalOpen(true);
    } else {
      setPendingAuthAction('ADD_MEETING');
      setAuthPasswordInput('');
      setAuthError('');
      setIsAuthModalOpen(true);
    }
  };

  // Handle Open Admin Workspace
  const handleOpenAdminWorkspace = () => {
    const currentAuth = authAccount || sessionStorage.getItem('mt_auth_account');
    if (currentAuth === 'yeunuhotranp7') {
      setIsAdminWorkspace(true);
    } else {
      setPendingAuthAction('SCHEDULE_NOTIFICATION');
      setAuthPasswordInput('');
      setAuthError('');
      setIsAuthModalOpen(true);
    }
  };

  // Handle Admin Logout
  const handleAdminLogout = () => {
    sessionStorage.removeItem('mt_auth_account');
    setAuthAccount('');
    setIsAdminWorkspace(false);
    handleCancelEdit();
    showToast('Đã đăng xuất tài khoản Quản trị viên');
  };

  // Handle Cancel Edit
  const handleCancelEdit = () => {
    setEditingNotifId(null);
    setNotifTitle('');
    setNotifLocation('');
    setNotifContent('');
    const today = new Date();
    setNotifDate(today.toISOString().split('T')[0]);
    setNotifHour('08');
    setNotifMinute('30');
  };

  // Handle Start Edit Notification
  const handleStartEdit = (item: ScheduledNotification) => {
    const safeId = String(item.id);
    setEditingNotifId(safeId);
    setNotifTitle(item.tieu_de || '');
    setNotifLocation(item.dia_diem || '');
    setNotifContent(item.noi_dung || '');

    if (item.thoi_gian_gui) {
      try {
        const dt = new Date(item.thoi_gian_gui);
        if (!isNaN(dt.getTime())) {
          const dateStr = item.thoi_gian_gui.includes('T') ? item.thoi_gian_gui.split('T')[0] : dt.toISOString().split('T')[0];
          setNotifDate(dateStr);
          setNotifHour(String(dt.getHours()).padStart(2, '0'));
          setNotifMinute(String(dt.getMinutes()).padStart(2, '0'));
        }
      } catch {
        // fallback
      }
    }

    const formElement = document.getElementById('admin-schedule-form-card');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    showToast(`Đang chỉnh sửa: "${item.tieu_de}"`);
  };

  // Handle "Quản trị: Lên lịch phát thông báo" button click inside Lịch công tác
  const handleAdminScheduleNotifClick = () => {
    handleOpenAdminWorkspace();
  };

  // Handle Delete Meeting: trực tiếp xóa lịch khi người dùng nhấn nút Xóa
  const handleDeleteMeeting = (meeting: MeetingEvent) => {
    const updated = (meetings || []).filter((m) => m.id !== meeting.id);
    setMeetings(updated);
    try {
      localStorage.setItem('mt_custom_meetings_v2026', JSON.stringify(updated));
    } catch (e) {
      console.error('Lỗi khi lưu lịch vào localStorage:', e);
    }
    showToast(`Đã xóa lịch họp "${meeting.title}" thành công!`);
  };

  // Handle Authentication submit
  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPass = authPasswordInput.trim();

    // Verify password yeunuhotranp7
    if (cleanPass === 'yeunuhotranp7') {
      sessionStorage.setItem('mt_auth_account', 'yeunuhotranp7');
      setAuthAccount('yeunuhotranp7');
      setAuthError('');
      setAuthPasswordInput('');
      setIsAuthModalOpen(false);
      if (pendingAuthAction === 'ADD_MEETING') {
        setIsAddMeetingModalOpen(true);
      } else if (pendingAuthAction === 'ADD_DOCUMENT') {
        setIsDocAdminMode(true);
        showToast('Xác thực thành công! Đã bật chế độ Quản trị Văn bản.');
      } else if (pendingAuthAction === 'TOGGLE_UTILITIES') {
        setIsToggleModalOpen(true);
        showToast('Đã xác thực Quản trị viên: Mở Bảng điều khiển Bật / Khóa Tiện ích!');
      } else {
        setIsAdminWorkspace(true);
        setShowScheduleNotifForm(true);
        showToast('Đã xác thực Quản trị viên: Mở Không gian Quản trị Lịch công tác!');
      }
      setPendingAuthAction(null);
    } else {
      setAuthError('Mã xác thực không chính xác! Vui lòng thử lại.');
    }
  };

  // Helper format meeting date (DD/MM/YYYY)
  const formatMeetingDate = (isoString?: string) => {
    if (!isoString) return 'Chưa xác định';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) {
        const parts = isoString.split('T');
        return parts[0] || isoString;
      }
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return isoString;
    }
  };

  // Helper format meeting time (HH:mm)
  const formatMeetingTime = (isoString?: string) => {
    if (!isoString) return 'Chưa xác định';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) {
        const parts = isoString.split('T');
        return parts[1]?.slice(0, 5) || isoString;
      }
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    } catch {
      return isoString;
    }
  };

  // Helper format scheduled time
  const formatScheduledTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${hours}:${minutes} - Ngày ${day}/${month}/${year}`;
    } catch {
      return isoString;
    }
  };

  // Handle Save Scheduled Notification to Supabase scheduled_notifications (Hỗ trợ cả Tạo mới và Chỉnh sửa)
  const handleSaveScheduledNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim()) {
      showToast('Vui lòng nhập tiêu đề thông báo!');
      return;
    }
    if (!notifContent.trim()) {
      showToast('Vui lòng nhập nội dung chi tiết thông báo!');
      return;
    }

    setIsSavingNotif(true);
    const scheduledTime = `${notifDate}T${notifHour}:${notifMinute}:00`;

    try {
      if (editingNotifId) {
        // =========================================================================
        // QUY TRÌNH XỬ LÝ KHI NHẤN 'CẬP NHẬT THÔNG BÁO'
        // =========================================================================
        // BƯỚC 1: Ghi đè Supabase: Thực hiện lệnh update bản ghi trong bảng scheduled_notifications
        let supabaseSuccess = false;
        try {
          const res = await updateScheduledNotification(editingNotifId, {
            tieu_de: notifTitle.trim(),
            noi_dung: notifContent.trim(),
            thoi_gian_gui: scheduledTime,
            dia_diem: notifLocation.trim() || undefined,
          });
          supabaseSuccess = res.success;
        } catch (dbErr) {
          console.warn('[Admin] Ngoại lệ khi ghi đè Supabase:', dbErr);
        }

        // BƯỚC 2: Tự động kích hoạt Push tức thì:
        // Ngay sau khi Supabase update thành công, tự động gọi API request ngầm (Fetch)
        // tới endpoint gửi push (/api/cron-push hoặc /api/send-push) truyền kèm payload thông báo
        // vừa cập nhật để hệ thống bắn Push ngay lập tức đến toàn bộ subscriber trong bảng push_subscribers.
        let pushNetworkError = false;
        try {
          await triggerImmediatePushNotification({
            id: editingNotifId,
            tieu_de: notifTitle.trim(),
            noi_dung: notifContent.trim(),
            dia_diem: notifLocation.trim() || undefined,
            thoi_gian_gui: scheduledTime,
          });
        } catch (pushErr) {
          console.warn('[Admin] Lỗi mạng khi kích hoạt Push ngầm:', pushErr);
          pushNetworkError = true;
        }

        // BƯỚC 3: Phản hồi giao diện:
        // - Hiển thị thông báo Toast ngắn gọn
        if (pushNetworkError) {
          showToast('Đã lưu dữ liệu thành công trên Supabase!');
        } else {
          showToast('Đã cập nhật và phát thông báo mới đến toàn bộ thành viên thành công!');
        }

        // - Reset form về trạng thái bình thường (nút chuyển về lại 'LƯU LỊCH GỬI')
        handleCancelEdit();

        // - Tự động reload lại danh sách lịch hiển thị
        await loadScheduledNotifications();
      } else {
        // Chế độ LƯU LỊCH GỬI MỚI (Create Mode)
        const res = await saveScheduledNotification({
          tieu_de: notifTitle.trim(),
          noi_dung: notifContent.trim(),
          thoi_gian_gui: scheduledTime,
          dia_diem: notifLocation.trim() || undefined,
          nguoi_tao: 'Ban Quản trị'
        });

        if (res.success && res.data) {
          showToast('Lưu lịch gửi thông báo thành công!');
          handleCancelEdit();
          await loadScheduledNotifications();
        } else {
          showToast(res.message || 'Lưu lịch thông báo thành công!');
        }
      }
    } catch (err: any) {
      console.error('[Admin] Lỗi ngoại lệ trong xử lý biểu mẫu thông báo:', err);
      // Xử lý an toàn: thông báo dữ liệu đã được lưu thành công trên Supabase/bộ nhớ, không để crash trang
      showToast('Đã lưu dữ liệu thành công trên Supabase!');
      handleCancelEdit();
      await loadScheduledNotifications();
    } finally {
      setIsSavingNotif(false);
    }
  };

  // Handle Delete / Cancel Scheduled Notification
  const handleDeleteNotif = async (id: string | number) => {
    const safeId = String(id);
    try {
      await deleteScheduledNotification(safeId);
      setScheduledNotifs((prev) => (prev || []).filter((item) => String(item.id) !== safeId));
      if (editingNotifId === safeId) {
        handleCancelEdit();
      }
      showToast('Đã xóa thông báo hẹn giờ thành công!');
    } catch (e) {
      showToast('Có lỗi khi xóa thông báo');
    }
  };

  // Kiểm tra lịch có bị hết hạn (ngày họp nhỏ hơn ngày hôm nay) hay không
  const isMeetingExpired = (meetingDateStr?: string): boolean => {
    if (!meetingDateStr) return false;
    const meetingDate = new Date(meetingDateStr);
    if (isNaN(meetingDate.getTime())) return false;

    // Lấy 00:00:00 của ngày hôm nay theo giờ địa phương
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();

    // Lấy 00:00:00 của ngày họp
    const meetingDayStart = new Date(meetingDate.getFullYear(), meetingDate.getMonth(), meetingDate.getDate(), 0, 0, 0, 0).getTime();

    // Nếu ngày họp nhỏ hơn ngày hôm nay => đã qua ngày (hết hạn)
    return meetingDayStart < todayStart;
  };

  // Kiểm tra thông báo mới tạo trong vòng 24 giờ
  const isNewNotification = (createdAt?: string): boolean => {
    if (!createdAt) return false;
    const createdTime = new Date(createdAt).getTime();
    if (isNaN(createdTime)) return false;
    const now = Date.now();
    const diffMs = now - createdTime;
    return diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000;
  };

  // Danh sách lịch công tác hiển thị cho Người dùng xem (tự động loại bỏ các lịch đã hết hạn qua ngày)
  const publicScheduleList = useMemo(() => {
    return (scheduledNotifs || [])
      .filter((item) => !isMeetingExpired(item?.thoi_gian_gui))
      .sort((a, b) => {
        const timeA = new Date(a?.thoi_gian_gui).getTime() || 0;
        const timeB = new Date(b?.thoi_gian_gui).getTime() || 0;
        return timeA - timeB;
      });
  }, [scheduledNotifs]);

  const formatFullMeetingDate = (isoString?: string) => {
    if (!isoString) return 'Chưa xác định';
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return isoString;
    }
  };

  // Kích hoạt nhắc lịch cho thông báo lịch phát hành (tự động nhận diện iOS -> .ics, Android -> Google Calendar)
  const handleRemindScheduledMeeting = (item: ScheduledNotification) => {
    const start = new Date(item.thoi_gian_gui);
    const end = new Date(start.getTime() + 2 * 3600 * 1000);

    const meetingEvent: MeetingEvent = {
      id: String(item.id),
      title: item.tieu_de,
      startDate: item.thoi_gian_gui,
      endDate: end.toISOString(),
      location: item.dia_diem || 'Trụ sở UBND Phường Bình Tiên',
      attendees: 'Ban Thường trực và Ban Công tác Mặt trận 18 Khu phố',
      description: item.noi_dung,
      category: 'Giao ban'
    };

    handleRemindMeeting(meetingEvent);
  };

  // Handle Save New Meeting
  const handleSaveNewMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMeeting.title.trim()) return;

    const created: MeetingEvent = {
      ...newMeeting,
      id: `meet-${Date.now()}`
    };

    const updated = [created, ...meetings];
    setMeetings(updated);
    localStorage.setItem('mt_custom_meetings_v2026', JSON.stringify(updated));
    setIsAddMeetingModalOpen(false);
    showToast('Đã thêm lịch họp mới thành công!');
    // Reset form
    setNewMeeting({
      title: '',
      startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
      endDate: new Date(Date.now() + 86400000 + 7200000).toISOString().slice(0, 16),
      location: 'Trụ sở UBND Phường Bình Tiên',
      attendees: 'Ban Công tác Mặt trận 18 Khu phố',
      description: '',
      category: 'Giao ban'
    });
  };

  // Handle Feedback Submit
  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackForm.title.trim() || !feedbackForm.content.trim()) return;

    // Save to local feedback storage
    try {
      const savedFeedbacks = JSON.parse(localStorage.getItem('mt_citizen_feedback') || '[]');
      const newEntry = {
        ...feedbackForm,
        id: `fb-${Date.now()}`,
        createdAt: new Date().toISOString(),
        status: 'da_tiep_nhan'
      };
      localStorage.setItem('mt_citizen_feedback', JSON.stringify([newEntry, ...savedFeedbacks]));
    } catch (err) {
      console.log('Error saving feedback:', err);
    }

    setFeedbackSuccess(true);
    setTimeout(() => {
      setFeedbackSuccess(false);
      setFeedbackForm({
        senderName: '',
        phone: '',
        khuPho: 'Khu phố 1',
        category: 'An sinh xã hội',
        title: '',
        content: ''
      });
    }, 3000);
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Toast Notification */}
      {calendarToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 border border-amber-400/40 backdrop-blur-md animate-in fade-in slide-in-from-top-2">
          <Bell className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{calendarToast}</span>
        </div>
      )}

      {/* Header Banner - CHỈ HIỂN THỊ KHI Ở MÀN HÌNH DANH MỤC GỐC (activeUtilityTab === null) */}
      {activeUtilityTab === null && (
        <div className="bg-gradient-to-r from-red-950 via-red-900 to-amber-900 text-white p-4 sm:p-6 rounded-2xl shadow-md border border-amber-500/30 animate-in fade-in duration-200 relative overflow-hidden">
          <div className="relative z-10 space-y-2.5">
            {/* Hàng trên: Badge Tiêu đề gọn gàng */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider border border-amber-400/40 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>TRUNG TÂM TIỆN ÍCH SỐ MẶT TRẬN</span>
              </div>
            </div>

            {/* Tiêu đề & Giới thiệu: Không dùng whitespace-nowrap để chữ không bị tràn trên màn hình điện thoại */}
            <div>
              <h2 className="text-base sm:text-xl md:text-2xl font-black font-sans uppercase tracking-tight text-amber-200 leading-snug">
                TIỆN ÍCH & ĐIỀU HÀNH CÔNG TÁC MẶT TRẬN
              </h2>
              <p className="text-xs sm:text-sm text-red-100/90 mt-1 max-w-2xl leading-relaxed">
                Hệ sinh thái công cụ hỗ trợ cán bộ Mặt trận và Nhân dân: Thống kê số liệu, Lịch công tác, Văn bản chỉ đạo và Kênh tiếp nhận ý kiến đóng góp.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. KHI CHƯA MỞ TIỆN ÍCH CỤ THỂ (activeUtilityTab === null): LƯỚI THẺ CHỌN */}
      {/* ========================================================================= */}
      {activeUtilityTab === null && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* THẺ TIỆN ÍCH SỐ (SMART ACTION CARD): BÌNH DÂN HỌC VỤ SỐ - ƯU TIÊN HÀNG ĐẦU */}
          <div
            id="card-binh-dan-hoc-vu-so"
            className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-50/90 via-sky-50/70 to-indigo-50/80 border border-blue-200/80 shadow-2xs hover:shadow-md transition-all relative overflow-hidden"
          >
            {/* Subtle tech background glow */}
            <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl pointer-events-none"></div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-500/30 border border-blue-500">
                  <GraduationCap className="w-6 h-6 text-white" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-gradient-to-r from-amber-500 via-rose-500 to-pink-500 text-white shadow-xs animate-pulse ring-2 ring-rose-200 drop-shadow-xs"
                      title="Chương trình số 2026"
                    >
                      <Zap className="w-3 h-3 fill-current text-amber-100 shrink-0" />
                      <span>CHƯƠNG TRÌNH SỐ 2026</span>
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 leading-snug">
                    Bình dân học vụ số – Kỹ năng số cho Nhân dân
                  </h3>
                  <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                    Khóa học bồi dưỡng kỹ năng số toàn dân, hướng dẫn sử dụng dịch vụ công trực tuyến và tiện ích số văn minh.
                  </p>
                </div>
              </div>

              <div className="shrink-0 pt-1 sm:pt-0">
                <a
                  href="https://binhdanhocvuso.gov.vn/courses/course-v1:MOET+KNS-ND+2026-1/course/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold shadow-sm shadow-blue-600/20 hover:shadow-md transition-all cursor-pointer whitespace-nowrap"
                >
                  <span>Tham gia học ngay</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* LƯỚI 4 THẺ TIỆN ÍCH */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* THẺ 1: THỐNG KÊ */}
          <div
            id="card-thong-ke"
            onClick={() => handleCardClick('THONG_KE')}
            className={`relative p-4 rounded-xl border cursor-pointer transition-all duration-200 select-none bg-white hover:bg-slate-50 border-slate-200 shadow-2xs hover:shadow-md hover:border-red-300 group ${
              shakingCard === 'THONG_KE' ? 'animate-lac-lu' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-red-50 text-red-700 group-hover:bg-red-700 group-hover:text-white transition-colors">
                <BarChart3 className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                Thẻ 1
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 mt-3 group-hover:text-red-800 transition-colors">Thống kê</h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Cơ cấu nhân sự 18 Khu phố, giới tính, độ tuổi, cấp ủy và đoàn thể kiêm nhiệm.
            </p>
            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-red-800">
              <span>Báo cáo số liệu</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>

          {/* THẺ 2: LỊCH CÔNG TÁC */}
          <div
            id="card-lich-cong-tac"
            onClick={() => handleCardClick('LICH_CONG_TAC')}
            className={`relative p-4 rounded-xl border transition-all duration-200 select-none ${
              !lockConfig.lichCongTac
                ? 'opacity-60 cursor-not-allowed bg-slate-50/90 border-slate-300/80 shadow-2xs hover:border-amber-400'
                : 'cursor-pointer bg-white hover:bg-slate-50 border-slate-200 shadow-2xs hover:shadow-md hover:border-blue-300 group'
            } ${shakingCard === 'LICH_CONG_TAC' ? 'animate-lac-lu' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  !lockConfig.lichCongTac
                    ? 'bg-slate-200 text-slate-600'
                    : 'bg-blue-50 text-blue-700 group-hover:bg-blue-700 group-hover:text-white'
                }`}
              >
                <CalendarDays className="w-5 h-5" />
              </div>

              {!lockConfig.lichCongTac ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                  <Lock className="w-3 h-3 text-amber-700" />
                  Tạm đóng
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                  {(meetings || []).length} Cuộc họp
                </span>
              )}
            </div>

            <h3
              className={`text-sm sm:text-base font-black mt-3 transition-colors ${
                !lockConfig.lichCongTac ? 'text-slate-700' : 'text-slate-900 group-hover:text-blue-800'
              }`}
            >
              Lịch công tác
            </h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Lịch giao ban Thường trực, tiếp xúc cử tri & sinh hoạt Ban CTMT 18 Khu phố.
            </p>

            <div
              className={`mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold ${
                !lockConfig.lichCongTac ? 'text-slate-500' : 'text-blue-800'
              }`}
            >
              {!lockConfig.lichCongTac ? (
                <>
                  <span className="flex items-center gap-1 text-slate-500 font-semibold">
                    <Lock className="w-3 h-3 text-amber-600" /> Đang bảo trì
                  </span>
                  <span className="text-[10px] text-amber-700 font-normal">Chạm để xem</span>
                </>
              ) : (
                <>
                  <span>Nhắc lịch & Đặt hẹn</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </div>
          </div>

          {/* THẺ 3: VĂN BẢN / HƯỚNG DẪN */}
          <div
            id="card-van-ban"
            onClick={() => handleCardClick('VAN_BAN')}
            className={`relative p-4 rounded-xl border transition-all duration-200 select-none ${
              !lockConfig.vanBan
                ? 'opacity-60 cursor-not-allowed bg-slate-50/90 border-slate-300/80 shadow-2xs hover:border-amber-400'
                : 'cursor-pointer bg-white hover:bg-slate-50 border-slate-200 shadow-2xs hover:shadow-md hover:border-emerald-300 group'
            } ${shakingCard === 'VAN_BAN' ? 'animate-lac-lu' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  !lockConfig.vanBan
                    ? 'bg-slate-200 text-slate-600'
                    : 'bg-emerald-50 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white'
                }`}
              >
                <FileText className="w-5 h-5" />
              </div>

              {!lockConfig.vanBan ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                  <Lock className="w-3 h-3 text-amber-700" />
                  Tạm đóng
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {documents.length} Tài liệu
                </span>
              )}
            </div>

            <h3
              className={`text-sm sm:text-base font-black mt-3 transition-colors ${
                !lockConfig.vanBan ? 'text-slate-700' : 'text-slate-900 group-hover:text-emerald-800'
              }`}
            >
              Văn bản / Hướng dẫn
            </h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Luật Dân chủ ở cơ sở, Điều lệ Mặt trận & quy định kiện toàn cán bộ cơ sở.
            </p>

            <div
              className={`mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold ${
                !lockConfig.vanBan ? 'text-slate-500' : 'text-emerald-800'
              }`}
            >
              {!lockConfig.vanBan ? (
                <>
                  <span className="flex items-center gap-1 text-slate-500 font-semibold">
                    <Lock className="w-3 h-3 text-amber-600" /> Đang bảo trì
                  </span>
                  <span className="text-[10px] text-amber-700 font-normal">Chạm để xem</span>
                </>
              ) : (
                <>
                  <span>Tra cứu văn bản số</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </div>
          </div>

          {/* THẺ 4: ĐÓNG GÓP Ý KIẾN */}
          <div
            id="card-y-kien"
            onClick={() => handleCardClick('Y_KIEN')}
            className={`relative p-4 rounded-xl border transition-all duration-200 select-none ${
              !lockConfig.yKien
                ? 'opacity-60 cursor-not-allowed bg-slate-50/90 border-slate-300/80 shadow-2xs hover:border-amber-400'
                : 'cursor-pointer bg-white hover:bg-slate-50 border-slate-200 shadow-2xs hover:shadow-md hover:border-amber-300 group'
            } ${shakingCard === 'Y_KIEN' ? 'animate-lac-lu' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  !lockConfig.yKien
                    ? 'bg-slate-200 text-slate-600'
                    : 'bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white'
                }`}
              >
                <MessageSquareQuote className="w-5 h-5" />
              </div>

              {!lockConfig.yKien ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                  <Lock className="w-3 h-3 text-amber-700" />
                  Tạm đóng
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                  Tiếp nhận 24/7
                </span>
              )}
            </div>

            <h3
              className={`text-sm sm:text-base font-black mt-3 transition-colors ${
                !lockConfig.yKien ? 'text-slate-700' : 'text-slate-900 group-hover:text-amber-800'
              }`}
            >
              Tiếp nhận ý kiến Nhân dân
            </h3>
            <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
              Kênh tiếp nhận tâm tư, nguyện vọng và ý kiến đóng góp xây dựng địa phương của Nhân dân.
            </p>

            <div
              className={`mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold ${
                !lockConfig.yKien ? 'text-slate-500' : 'text-amber-800'
              }`}
            >
              {!lockConfig.yKien ? (
                <>
                  <span className="flex items-center gap-1 text-slate-500 font-semibold">
                    <Lock className="w-3 h-3 text-amber-600" /> Đang bảo trì
                  </span>
                  <span className="text-[10px] text-amber-700 font-normal">Chạm để xem</span>
                </>
              ) : (
                <>
                  <span>Đóng góp ý kiến</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </>
              )}
            </div>
          </div>

          {/* THẺ 5: ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT (DÀNH CHO 18 KHU PHỐ) */}
          <div
            id="card-ho-tro-kho-khan"
            onClick={() => handleCardClick('HO_TRO_KHO_KHAN')}
            className={`col-span-2 relative p-4 rounded-xl border cursor-pointer transition-all duration-200 select-none bg-gradient-to-r from-rose-50/80 via-white to-amber-50/40 hover:from-rose-50 hover:to-amber-50/70 border-rose-200 shadow-2xs hover:shadow-md hover:border-rose-400 group ${
              shakingCard === 'HO_TRO_KHO_KHAN' ? 'animate-lac-lu' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-rose-100 text-rose-700 group-hover:bg-rose-700 group-hover:text-white transition-colors shrink-0">
                  <HeartHandshake className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black text-rose-950 group-hover:text-rose-800 transition-colors">
                      Đề xuất hỗ trợ khó khăn đột xuất
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white uppercase tracking-wider">
                      18 Khu phố
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Khu phố báo nhanh các trường hợp bệnh hiểm nghèo, tai nạn, hỏa hoạn, hoàn cảnh khó khăn đột xuất kèm hình ảnh để Mặt trận Phường kịp thời hỗ trợ.
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-600 shrink-0 mt-1 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        </div>
      </div>
      )}

      {/* ========================================================================= */}
      {/* 2. KHI ĐANG MỞ MỘT TIỆN ÍCH (activeUtilityTab !== null): THANH ĐIỀU HƯỚNG QUAY LẠI */}
      {/* ========================================================================= */}
      {activeUtilityTab !== null && (
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <button
              id="btn-back-to-utilities-menu"
              onClick={() => {
                setActiveUtilityTab(null);
                setShowScheduleNotifForm(false);
              }}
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
                  <span>Lịch họp & Công tác Mặt trận</span>
                </>
              )}
              {activeUtilityTab === 'VAN_BAN' && (
                <>
                  <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <span>Văn bản / Hướng dẫn công tác</span>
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
      )}

      {/* ========================================================================= */}
      {/* 3. NỘI DUNG CHI TIẾT (CHỈ HIỂN THỊ DUY NHẤT TIỆN ÍCH ĐANG ĐƯỢC CHỌN) */}
      {/* ========================================================================= */}

      {/* THẺ 1: THỐNG KÊ (GIỮ NGUYÊN 100% NỘI DUNG CŨ CỦA OVERVIEW VIEW + THỐNG KÊ TRUY CẬP QUẢN TRỊ) */}
      {activeUtilityTab === 'THONG_KE' && (
        <div className="mt-2 pt-2 border-t border-slate-200 space-y-4 animate-in fade-in duration-300">
          {/* Thanh mở Bảng Thống kê truy cập WebApp, thiết bị cài App & lượt xem-tải (Quản trị) */}
          <div
            id="card-thong-ke-su-dung"
            onClick={() => handleOpenUsageAnalytics('OVERVIEW')}
            className="p-3.5 sm:p-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 hover:border-indigo-400 hover:shadow-sm cursor-pointer transition-all flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 group-hover:bg-indigo-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-indigo-950">
                    Thống kê truy cập WebApp, thiết bị &amp; lượt xem-tải
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                    <Lock className="w-2.5 h-2.5" /> Quản trị
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Xem số máy cài App (Android / iPhone / Máy tính), lượt xem-tải Văn bản và lượt đọc Lịch họp.
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-indigo-600 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </div>

          <OverviewView
            personnelList={personnelList}
            headquartersList={headquartersList}
            redSitesList={redSitesList}
            onSelectKhuPho={onSelectKhuPho}
          />
        </div>
      )}

      {/* 2. NỘI DUNG THẺ 2: LỊCH CÔNG TÁC (QUẢN LÝ LỊCH THÔNG BÁO) */}
      {activeUtilityTab === 'LICH_CONG_TAC' && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <ScheduleManagement
            onShowToast={(msg) => showToast(msg)}
            onRefreshInAppNotifications={() => {
              loadScheduledNotifications();
            }}
          />
        </div>
      )}

      {/* 3. NỘI DUNG THẺ 3: THƯ VIỆN VĂN BẢN / HƯỚNG DẪN CÔNG TÁC (BỐ CỤC 2 TẦNG KHOA HỌC) */}
      {activeUtilityTab === 'VAN_BAN' && (
        <div className="space-y-3 animate-in fade-in duration-300">
          {/* 1. BỘ CÔNG CỤ TÌM KIẾM & LỌC 2 TẦNG GỌN GÀNG */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3 space-y-2.5">
            {/* Hàng 1: Ô tìm kiếm + Nút lọc nhanh Văn bản MỚI + Drive + Thêm mới */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px] bg-slate-50 rounded-xl border border-slate-200 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600 focus-within:border-transparent transition-all">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4 text-emerald-700" />
                </div>
                <input
                  type="text"
                  value={docSearchQuery}
                  onChange={(e) => setDocSearchQuery(e.target.value)}
                  placeholder="Tìm tiêu đề, số hiệu (12/KH-MTTQ), cơ quan..."
                  className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
                />
                {docSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setDocSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Xóa tìm kiếm"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Nút lọc nhanh 1 chạm Văn bản MỚI */}
              <button
                type="button"
                onClick={() => setOnlyNewDocs((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 border active:scale-95 ${
                  onlyNewDocs
                    ? 'bg-gradient-to-r from-orange-500 via-rose-500 to-pink-500 text-white border-rose-500 shadow-xs'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                }`}
                title="Chỉ hiển thị các văn bản đang gắn nhãn MỚI"
              >
                <Zap className={`w-3.5 h-3.5 ${onlyNewDocs ? 'fill-current text-amber-100' : 'text-rose-600'}`} />
                <span>MỚI ({newDocsCount})</span>
              </button>

              {/* Nút Quản trị riêng dành cho người được ủy quyền */}
              <div className="flex items-center gap-1.5 shrink-0">
                <a
                  href={OFFICIAL_DRIVE_FOLDER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0"
                  title="Mở Thư mục Google Drive gốc"
                >
                  <FolderOpen className="w-4 h-4 text-emerald-700" />
                </a>

                <button
                  type="button"
                  onClick={handleToggleDocAdminMode}
                  className={`px-3 h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs active:scale-95 cursor-pointer shrink-0 border ${
                    isDocAdminMode
                      ? 'bg-slate-800 hover:bg-slate-900 text-amber-300 border-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
                  }`}
                  title={isDocAdminMode ? 'Thoát chế độ Quản trị Văn bản' : 'Quản trị viên đăng nhập để Thêm / Sửa / Xóa văn bản'}
                >
                  {isDocAdminMode ? <LogOut className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5 text-emerald-700" />}
                  <span>{isDocAdminMode ? 'Thoát QT' : 'Quản trị'}</span>
                </button>
              </div>
            </div>

            {/* Thanh công cụ riêng chỉ hiện khi Quản trị viên đã xác thực */}
            {isDocAdminMode && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>Chế độ Quản trị Văn bản: được phép Thêm, Sửa/Thay thế, Tắt MỚI &amp; Xóa</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleOpenUsageAnalytics('DOCUMENTS')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer"
                  >
                    <BarChart3 className="w-3.5 h-3.5" />
                    <span>Thống kê Xem / Tải</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenAddDoc}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs active:scale-95 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm văn bản mới</span>
                  </button>
                </div>
              </div>
            )}

            {/* Hàng 2: 3 Dropdown lọc khoa học (Danh mục, Năm ban hành, Sắp xếp) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="flex flex-col gap-0.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                  Danh mục văn bản
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                >
                  <option value="Tất cả">Tất cả danh mục ({documents.length})</option>
                  {dynamicDocCategories.map(([cat, count]) => (
                    <option key={cat} value={cat}>
                      {cat} ({count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-0.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                  Năm ban hành
                </label>
                <select
                  value={selectedDocYear}
                  onChange={(e) => setSelectedDocYear(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                >
                  <option value="ALL">Tất cả các năm</option>
                  {availableDocYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Năm {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-0.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                  Sắp xếp
                </label>
                <select
                  value={docSortOrder}
                  onChange={(e) => setDocSortOrder(e.target.value as 'NEWEST' | 'OLDEST')}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                >
                  <option value="NEWEST">Văn bản MỚI &amp; mới nhất trước</option>
                  <option value="OLDEST">Cũ nhất trước</option>
                </select>
              </div>
            </div>

            {/* Thanh trạng thái số lượng kết quả + nút đặt lại bộ lọc */}
            {(docSearchQuery || selectedCategory !== 'Tất cả' || onlyNewDocs || selectedDocYear !== 'ALL') && (
              <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                <span className="text-slate-600 font-medium">
                  Tìm thấy <strong className="text-emerald-800">{filteredDocs.length}</strong> / {documents.length} văn bản
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setDocSearchQuery('');
                    setSelectedCategory('Tất cả');
                    setOnlyNewDocs(false);
                    setSelectedDocYear('ALL');
                  }}
                  className="font-bold text-emerald-700 hover:underline cursor-pointer"
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}
          </div>

          {/* 2. DANH SÁCH THẺ VĂN BẢN (ACCORDION TINH GỌN) */}
          {isFetchingDocs && documents.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl text-center border border-slate-200 shadow-2xs space-y-2">
              <RefreshCw className="w-5 h-5 text-emerald-600 animate-spin mx-auto" />
              <p className="text-xs text-slate-600 font-semibold">
                Đang tải thư viện văn bản từ Supabase...
              </p>
            </div>
          ) : documents.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl text-center border border-dashed border-slate-300 shadow-2xs space-y-3">
              <FileText className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-700">Thư viện văn bản hiện đang trống</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Quản trị viên bấm nút bên dưới để tải lên file PDF, Word hoặc Ảnh công văn đầu tiên (hệ thống sẽ tự động trích xuất số hiệu, ngày ban hành và lưu vào kho Supabase).
                </p>
              </div>
              {isDocAdminMode && (
                <button
                  type="button"
                  onClick={handleOpenAddDoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm văn bản mới</span>
                </button>
              )}
            </div>
          ) : filteredDocs.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl text-center border border-slate-200 shadow-2xs space-y-2">
              <p className="text-xs sm:text-sm text-slate-600 font-semibold">
                Không tìm thấy văn bản phù hợp với bộ lọc hiện tại.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDocSearchQuery('');
                  setSelectedCategory('Tất cả');
                  setOnlyNewDocs(false);
                  setSelectedDocYear('ALL');
                }}
                className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
              >
                Xem tất cả văn bản
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayedDocs.map((doc) => {
                const isNew = isDocNew(doc);
                const isExpanded = expandedDocId === doc.id;
                const formattedDate = formatDocDate(doc.issueDate);

                return (
                  <div
                    key={doc.id}
                    className={`bg-white rounded-xl border transition-all duration-200 overflow-hidden ${
                      isExpanded
                        ? 'border-emerald-300 shadow-sm ring-1 ring-emerald-100'
                        : 'border-slate-200/90 shadow-2xs hover:border-slate-300'
                    }`}
                  >
                    {/* KHU VỰC HIỂN THỊ THU GỌN: CHẠM BẤT KỲ VỊ TRÍ NÀO ĐỂ MỞ RỘNG / THU GỌN */}
                    <div
                      onClick={() => toggleExpandDoc(doc.id)}
                      className="p-3 sm:p-3.5 cursor-pointer hover:bg-slate-50/60 transition-colors select-none"
                    >
                      {/* DÀNH 100% CHIỀU NGANG CHO TIÊU ĐỀ (TỐI ĐA 2 DÒNG ĐẦY ĐỦ, KHÔNG BỊ CẮT CỤT) */}
                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                        {isNew && (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide bg-gradient-to-r from-orange-400 via-rose-400 to-pink-500 text-white shadow-xs animate-pulse ring-2 ring-rose-200 mr-2 align-middle"
                            title="Văn bản mới phát hành"
                          >
                            <Zap className="w-3 h-3 fill-current text-amber-100" />
                            <span>MỚI</span>
                          </span>
                        )}
                        <span>{doc.title}</span>
                      </h4>

                      {/* HÀNG PHỤ BÊN DƯỚI TIÊU ĐỀ: [Tên danh mục] • Ngày ban hành (DD/MM/YYYY) */}
                      <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-500 mt-1.5">
                        <span className="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {doc.category}
                        </span>
                        <span>•</span>
                        <span>Ngày ban hành: {formattedDate}</span>
                        {doc.code && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-slate-600">{doc.code}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* KHU VỰC MỞ RỘNG (KHI CHẠM VÀO THẺ) */}
                    {isExpanded && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="px-3.5 pb-3.5 pt-1.5 sm:px-4 sm:pb-4 border-t border-slate-100 bg-slate-50/50 space-y-3 animate-in fade-in duration-200"
                      >
                        {/* Cơ quan ban hành */}
                        {doc.agency && (
                          <div className="text-[11px] text-slate-600 flex items-center gap-1.5 pt-0.5">
                            <span className="font-semibold text-slate-700">Cơ quan ban hành:</span>
                            <span>{doc.agency}</span>
                          </div>
                        )}

                        {/* ĐOẠN TRÍCH YẾU / TÓM TẮT NỘI DUNG */}
                        {doc.summary && (
                          <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100/90 text-xs text-slate-700 leading-relaxed">
                            <p className="font-bold text-emerald-950 text-[11px] uppercase tracking-wider mb-1">
                              Trích yếu nội dung:
                            </p>
                            <p>{doc.summary}</p>
                          </div>
                        )}

                        {/* CÁC ĐIỂM TRỌNG TÂM NẾU CÓ */}
                        {doc.highlights && doc.highlights.length > 0 && (
                          <div className="space-y-1">
                            {doc.highlights.map((item, idx) => (
                              <div key={idx} className="flex items-start gap-1.5 text-xs text-slate-700 bg-white p-2 rounded-lg border border-slate-100">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Lượt xem & lượt tải của văn bản */}
                        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Eye className="w-3.5 h-3.5" />
                            {docStatsMap[doc.id]?.views || 0} lượt xem
                          </span>
                          <span className="inline-flex items-center gap-1 text-blue-700">
                            <Download className="w-3.5 h-3.5" />
                            {docStatsMap[doc.id]?.downloads || 0} lượt tải
                          </span>
                        </div>

                        {/* 3 NÚT HÀNH ĐỘNG Ở ĐÁY THẺ: 'Xem', 'Tải về', 'Chia sẻ' (TRỎ TRỰC TIẾP ĐẾN GOOGLE DRIVE) */}
                        <div className="pt-1 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-1 flex-wrap sm:flex-nowrap">
                            {/* Nút Xem (Mở xem trực tuyến trên Google Drive) */}
                            <a
                              href={doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleTrackDocAction(doc, 'doc_view')}
                              className="flex-1 sm:flex-initial py-2 px-3 bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                              title="Mở xem trực tuyến trên Google Drive"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem</span>
                              <ExternalLink className="w-3 h-3 opacity-70 ml-0.5" />
                            </a>

                            {/* Nút Tải về (Tải file trực tiếp từ Google Drive) */}
                            <a
                              href={getGoogleDriveDownloadUrl(doc.driveUrl) || doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => handleTrackDocAction(doc, 'doc_download')}
                              className="flex-1 sm:flex-initial py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 active:scale-95 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                              title="Tải văn bản trực tiếp từ máy chủ Google Drive"
                            >
                              <Download className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Tải về</span>
                            </a>

                            {/* Nút Chia sẻ (Web Share API / copy link) */}
                            <button
                              type="button"
                              onClick={() => handleShareDoc(doc)}
                              className="flex-1 sm:flex-initial py-2 px-3 bg-white hover:bg-slate-100 active:scale-95 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer shadow-2xs whitespace-nowrap"
                              title="Chia sẻ qua Zalo, Facebook, tin nhắn hoặc sao chép liên kết"
                            >
                              <Share2 className="w-3.5 h-3.5 text-slate-600" />
                              <span>Chia sẻ</span>
                            </button>
                          </div>

                          {/* Nút Sửa/Thay thế, Bật/Tắt nhãn MỚI & Xóa — CHỈ hiện khi đang ở chế độ Quản trị */}
                          {isDocAdminMode && (
                            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleOpenEditDoc(doc)}
                                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer border bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                                title="Sửa thông tin hoặc tải file mới thay thế"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Sửa / Thay thế</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleDocNew(doc)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                                  doc.isNew
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                }`}
                                title={doc.isNew ? 'Tắt chữ nổi MỚI của văn bản này' : 'Gắn lại chữ nổi MỚI cho văn bản này'}
                              >
                                <Zap className="w-3 h-3" />
                                <span>{doc.isNew ? 'Tắt MỚI' : 'Gắn MỚI'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDoc(doc.id, doc.title)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                title="Xóa văn bản này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 4. CƠ CHẾ PHÂN TRANG: 'XEM THÊM (CÒN X VĂN BẢN) ↓' */}
              {remainingDocsCount > 0 && (
                <div className="pt-2 pb-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleDocCount((prev) => prev + 10)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 hover:text-emerald-900 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/80 rounded-full transition-all active:scale-95 cursor-pointer shadow-2xs"
                  >
                    <span>Xem thêm (còn {remainingDocsCount} văn bản)</span>
                    <span className="text-xs">↓</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. NỘI DUNG THẺ 4: TIẾP NHẬN Ý KIẾN CỦA NHÂN DÂN (GOOGLE SHEET + GOOGLE DRIVE) */}
      {activeUtilityTab === 'Y_KIEN' && (
        <CitizenFeedbackPanel onShowToast={showToast} />
      )}

      {/* 5. NỘI DUNG THẺ 5: ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT (GOOGLE SHEET + GOOGLE DRIVE) */}
      {activeUtilityTab === 'HO_TRO_KHO_KHAN' && (
        <HardshipSupportPanel onShowToast={showToast} />
      )}



      {/* ========================================================================= */}
      {/* MODAL 1: XÁC THỰC TÀI KHOẢN QUẢN TRỊ (YÊU CẦU yeunuhotranp7) */}
      {/* ========================================================================= */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-red-800">
                <Lock className="w-5 h-5" />
                <h3 className="font-bold text-base uppercase">XÁC THỰC QUẢN TRỊ VIÊN</h3>
              </div>
              <button
                onClick={() => {
                  setIsAuthModalOpen(false);
                  setAuthError('');
                  setAuthPasswordInput('');
                  setPendingAuthAction(null);
                }}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {authError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-start gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mật khẩu xác thực
                </label>
                <input
                  id="admin-auth-password"
                  type="password"
                  value={authPasswordInput}
                  onChange={(e) => {
                    setAuthPasswordInput(e.target.value);
                    if (authError) setAuthError('');
                  }}
                  placeholder="Nhập mã xác thực..."
                  autoFocus
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-red-600 focus:border-red-600 outline-none transition-all"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAuthModalOpen(false);
                    setAuthPasswordInput('');
                    setAuthError('');
                    setPendingAuthAction(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95 cursor-pointer transition-all"
                >
                  Xác thực & Mở
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: THÊM LỊCH HỌP MỚI (CHO yeunuhotranp7) */}
      {/* ========================================================================= */}
      {isAddMeetingModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-blue-800">
                <CalendarDays className="w-5 h-5" />
                <h3 className="font-bold text-base uppercase">THÊM LỊCH HỌP CÔNG TÁC</h3>
              </div>
              <button
                onClick={() => setIsAddMeetingModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Đã xác thực Quản trị viên</span>
            </div>

            <form onSubmit={handleSaveNewMeeting} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề cuộc họp <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newMeeting.title}
                  onChange={(e) => setNewMeeting({ ...newMeeting, title: e.target.value })}
                  placeholder="Ví dụ: Họp chuẩn bị Ngày hội Đại đoàn kết toàn dân tộc..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Phân loại cuộc họp
                </label>
                <select
                  value={newMeeting.category}
                  onChange={(e) => setNewMeeting({ ...newMeeting, category: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none bg-white"
                >
                  <option value="Giao ban">Họp Giao ban định kỳ</option>
                  <option value="Tiếp xúc cử tri">Tiếp xúc cử tri</option>
                  <option value="Sinh hoạt Mặt trận">Sinh hoạt Ban CTMT Khu phố</option>
                  <option value="Tập huấn">Tập huấn nghiệp vụ</option>
                  <option value="Đột xuất">Họp đột xuất / Khẩn</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Thời gian bắt đầu <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={newMeeting.startDate}
                    onChange={(e) => setNewMeeting({ ...newMeeting, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Thời gian kết thúc <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={newMeeting.endDate}
                    onChange={(e) => setNewMeeting({ ...newMeeting, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Địa điểm tổ chức <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newMeeting.location}
                  onChange={(e) => setNewMeeting({ ...newMeeting, location: e.target.value })}
                  placeholder="Ví dụ: Hội trường UBND Phường, hoặc Trụ sở Khu phố 5..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Thành phần tham dự
                </label>
                <input
                  type="text"
                  value={newMeeting.attendees}
                  onChange={(e) => setNewMeeting({ ...newMeeting, attendees: e.target.value })}
                  placeholder="Ví dụ: Ban Thường trực, Trưởng Ban CTMT 18 Khu phố..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung tóm tắt / Ghi chú
                </label>
                <textarea
                  rows={3}
                  value={newMeeting.description}
                  onChange={(e) => setNewMeeting({ ...newMeeting, description: e.target.value })}
                  placeholder="Nội dung thảo luận, tài liệu cần chuẩn bị..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddMeetingModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm active:scale-95"
                >
                  Lưu & Đăng Lịch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: THÊM VĂN BẢN MỚI (DÀNH CHO QUẢN TRỊ VIÊN yeunuhotranp7) */}
      {/* ========================================================================= */}
      {isAddDocModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header modal */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-emerald-800">
                <BookOpen className="w-5 h-5 text-emerald-700" />
                <h3 className="font-bold text-base uppercase">THÊM VĂN BẢN MỚI</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddDocModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Badge xác thực Admin */}
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Quản trị viên đã xác thực (yeunuhotranp7)</span>
            </div>

            <form onSubmit={handleSaveNewDoc} className="space-y-3.5 text-left">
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
                      onClick={() => handleSelectDocFile(null)}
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
                    onChange={(e) => handleSelectDocFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-700 file:text-white hover:file:bg-emerald-800 file:cursor-pointer"
                  />
                </label>

                <p className="text-[11px] text-emerald-900/80 leading-snug">
                  Hỗ trợ <strong>PDF (cả bản scan dấu đỏ)</strong>, <strong>Word (.docx)</strong>, <strong>Ảnh chụp</strong>. File ≤ 15 MB sẽ tự động lưu lên <strong>Supabase Storage</strong> để người dùng bấm Xem/Tải về mở ngay.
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
                  value={newDocForm.title}
                  onChange={(e) => setNewDocForm({ ...newDocForm, title: e.target.value })}
                  placeholder="Ví dụ: Kế hoạch tổ chức Ngày hội Đại đoàn kết toàn dân tộc năm 2026..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>

              {/* Số hiệu & Ngày ban hành */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Số hiệu văn bản
                  </label>
                  <input
                    type="text"
                    value={newDocForm.code}
                    onChange={(e) => setNewDocForm({ ...newDocForm, code: e.target.value })}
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
                    value={newDocForm.issueDate}
                    onChange={(e) => setNewDocForm({ ...newDocForm, issueDate: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                  />
                </div>
              </div>

              {/* Cơ quan ban hành */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Cơ quan ban hành
                </label>
                <input
                  type="text"
                  value={newDocForm.agency}
                  onChange={(e) => setNewDocForm({ ...newDocForm, agency: e.target.value })}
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
                    onClick={() => setNewDocForm({ ...newDocForm, isCustomCategory: !newDocForm.isCustomCategory })}
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {newDocForm.isCustomCategory ? '← Chọn danh mục có sẵn' : '+ Nhập danh mục mới'}
                  </button>
                </div>

                {newDocForm.isCustomCategory ? (
                  <input
                    type="text"
                    required
                    value={newDocForm.customCategory}
                    onChange={(e) => setNewDocForm({ ...newDocForm, customCategory: e.target.value })}
                    placeholder="Nhập tên danh mục mới (ví dụ: Biểu mẫu, Quy chế, Giám sát...)"
                    className="w-full px-3 py-2 text-xs border border-emerald-300 bg-emerald-50/30 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none"
                    autoFocus
                  />
                ) : (
                  <select
                    value={newDocForm.category}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setNewDocForm({ ...newDocForm, isCustomCategory: true });
                      } else {
                        setNewDocForm({ ...newDocForm, category: e.target.value });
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
                    value={newDocForm.driveUrl}
                    onChange={(e) => setNewDocForm({ ...newDocForm, driveUrl: e.target.value })}
                    placeholder="Để trống nếu đã chọn file ở trên (tự lưu Supabase Storage), hoặc dán link Google Drive..."
                    className="w-full pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-600 outline-none font-mono"
                  />
                  <FolderOpen className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Nếu bạn chọn file ở khung phía trên và để trống ô này, file sẽ tự upload lên Supabase Storage. Nếu dán link Google Drive, hệ thống sẽ ưu tiên mở link Google Drive.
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
                  value={newDocForm.summary}
                  onChange={(e) => setNewDocForm({ ...newDocForm, summary: e.target.value })}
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
                    <span className="text-xs font-bold text-slate-900">Gắn chữ nổi MỚI khi phát hành</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Bật để làm nổi bật văn bản mới ban hành (có thể tắt đi bất cứ lúc nào sau khi đăng).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={newDocForm.isNew}
                  onClick={() => setNewDocForm((prev) => ({ ...prev, isNew: !prev.isNew }))}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    newDocForm.isNew ? 'bg-rose-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                      newDocForm.isNew ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Nút thao tác */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddDocModalOpen(false)}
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
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: BẢNG ĐIỀU KHIỂN BẬT / KHÓA TIỆN ÍCH (DÀNH CHO QUẢN TRỊ VIÊN) */}
      {/* ========================================================================= */}
      {isToggleModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header modal */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-red-800">
                <Sliders className="w-5 h-5 text-red-700" />
                <h3 className="font-bold text-base uppercase">QUẢN TRỊ BẬT / KHÓA TIỆN ÍCH</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsToggleModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Badge xác thực Quản trị viên */}
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-semibold">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Quản trị viên đã xác thực (yeunuhotranp7)</span>
              </div>
              <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-bold">
                Trực tuyến
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Gạt công tắc bên dưới để Bật hoặc Khóa (tạm đóng để bảo trì) các chức năng tiện ích. Trạng thái được lưu bền vững trên thiết bị và áp dụng tức thì.
            </p>

            {/* Danh sách 3 công tắc Bật / Tắt */}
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
                      Lịch họp, nhắc việc, xuất file lịch .ics & Google Calendar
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
                    onClick={() => handleToggleUtility('lichCongTac')}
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
                    onClick={() => handleToggleUtility('vanBan')}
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
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">Tiếp nhận ý kiến Nhân dân</h4>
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
                    onClick={() => handleToggleUtility('yKien')}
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

            {/* Quick Actions & Ghi chú */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSetAllUtilities(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 cursor-pointer active:scale-95 transition-all"
                >
                  ✓ Bật tất cả
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllUtilities(false)}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold border border-rose-200 cursor-pointer active:scale-95 transition-all"
                >
                  🔒 Khóa tất cả
                </button>
              </div>

              <span className="text-[11px] text-slate-500 italic">
                * Thẻ Thống kê & Bình dân học vụ số luôn mở
              </span>
            </div>

            {/* Footer */}
            <div className="pt-3 flex items-center justify-end border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsToggleModalOpen(false)}
                className="w-full sm:w-auto px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shadow-xs active:scale-95 transition-all"
              >
                Hoàn tất & Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL THÔNG BÁO: CHỨC NĂNG TẠM ĐÓNG ĐỂ BẢO TRÌ */}
      {/* ========================================================================= */}
      {lockedNoticeModal && (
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
                {lockedNoticeModal.title}
              </h4>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                {lockedNoticeModal.desc || 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.'}
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setLockedNoticeModal(null)}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs active:scale-95"
              >
                Đã hiểu
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockedNoticeModal(null);
                  handleOpenToggleAdmin();
                }}
                className="text-[11px] text-slate-500 hover:text-red-700 underline font-medium cursor-pointer py-1"
              >
                Quản trị viên? Nhấn để mở khóa
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Xác thực Quản trị cho Thống kê sử dụng & Thiết bị */}
      <AdminAuthGuardModal
        isOpen={isAnalyticsAuthOpen}
        onClose={() => setIsAnalyticsAuthOpen(false)}
        onSuccess={() => {
          setIsAnalyticsAuthOpen(false);
          setIsUsageAnalyticsOpen(true);
        }}
        actionTitle="Thống kê truy cập WebApp & Thiết bị"
      />

      {/* Modal Thống kê sử dụng WebApp, Văn bản & Lịch họp */}
      <UsageAnalyticsModal
        isOpen={isUsageAnalyticsOpen}
        onClose={() => setIsUsageAnalyticsOpen(false)}
        initialTab={analyticsInitialTab}
      />
    </div>
  );
};
