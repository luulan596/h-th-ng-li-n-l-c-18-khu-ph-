import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Header } from './components/Header';
import { DirectorySection, filterAndSortPersonnel, exportPersonnelToCsv } from './features/directory';
import { MapSection } from './features/map';
import { QuickCallModal } from './components/QuickCallModal';
import { AppsScriptModal } from './components/AppsScriptModal';
import { PersonnelFormModal } from './components/PersonnelFormModal';
import { BottomNav } from './components/BottomNav';
import { RedAddressesSection } from './features/red-addresses';
import { ExcelImportModal } from './components/ExcelImportModal';
import { FeedbackSection } from './features/feedback';
import { OverviewView } from './components/OverviewView';
import { UtilitiesSection } from './features/utilities';
import { NotificationModal } from './components/NotificationModal';
import { AdminAuthGuardModal, checkIsAdmin } from './components/AdminAuthGuardModal';
import {
  fetchAllPersonnel,
  fetchAllHeadquarters,
  fetchAllRedSites,
  savePersonnel,
  deletePersonnel,
  saveRedSite,
  registerPushSubscriber,
  startNotificationBackgroundScheduler,
  getInAppNotifications,
  syncInAppNotificationsFromSupabase,
  subscribeToScheduledNotificationsRealtime,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  saveInAppNotification,
  playNotificationSound,
  InAppNotificationItem,
  VAPID_PUBLIC_KEY,
  urlBase64ToUint8Array,
  trackAppOpenOncePerSession,
  trackUsageEvent
} from './services';

import { Personnel, FilterState, SyncStatus, Headquarters, RedSite, TabType } from './types';
import { INITIAL_PERSONNEL_DATA, BAN_THUONG_TRUC_DATA, ADMINISTRATIVE_HEADQUARTERS, INITIAL_RED_SITES_DATA } from './data/initialData';
import { isBanThuongTruc, isChuyenVien, isKeyLeader, isDeputyLeader, isThanhVien, isPartyOfficial, isOtherForce, getOtherForceName, removeVietnameseTones } from './utils/helpers';
import { Grid, Table, Plus, Download, RefreshCw, Database, MapPin, Users, Landmark, FileSpreadsheet, RotateCcw, Mail, BarChart3, Bell, ShieldPlus, CheckCircle2 } from 'lucide-react';

export default function App() {
  // --- Persistent Local & Google Sheet Data State ---
  const [personnelList, setPersonnelList] = useState<Personnel[]>(() => {
    const saved = localStorage.getItem('mt_personnel_data');
    if (saved) {
      try {
        const parsed: Personnel[] = JSON.parse(saved);
        const withoutBTT = parsed.filter(p => String(p.khuPho || '') !== 'Ban Thường trực' && !String(p.id || '').startsWith('btt-'));
        return [...BAN_THUONG_TRUC_DATA, ...withoutBTT];
      } catch (e) { /* fallback */ }
    }
    return INITIAL_PERSONNEL_DATA;
  });

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => {
    const savedUrl = localStorage.getItem('mt_apps_script_url') || '';
    return {
      isConnected: !!savedUrl,
      webAppUrl: savedUrl,
      lastSynced: null,
      statusMessage: savedUrl ? 'Đã lưu đường dẫn Google Sheet' : 'Chưa kết nối',
      isLoading: false,
    };
  });

  // Save to localStorage whenever data changes
  useEffect(() => {
    localStorage.setItem('mt_personnel_data', JSON.stringify(personnelList));
  }, [personnelList]);

  // --- UI View States ---
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    try {
      const saved = sessionStorage.getItem('mttq_active_tab');
      if (saved && ['LIST', 'MAP', 'SITES', 'FEEDBACK', 'STATS'].includes(saved)) {
        return saved as TabType;
      }
    } catch { /* ignore */ }
    return 'LIST';
  });

  useEffect(() => {
    sessionStorage.setItem('mttq_active_tab', activeTab);
  }, [activeTab]);

  const [viewMode, setViewMode] = useState<'GRID' | 'TABLE'>('GRID');

  // --- Headquarters State (18 Trụ sở Khu phố + 5 Cơ quan Phường) ---
  const [headquartersList, setHeadquartersList] = useState<Headquarters[]>(() => {
    const saved = localStorage.getItem('mt_headquarters_data_v18');
    if (saved) {
      try {
        const parsed: Headquarters[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.filter(p => p.loaiTruSo === 'khu_pho').length >= 18) {
          return parsed.map(item => {
            if (item.id === 'ubnd-phuong' || item.tenTruSo === 'Ủy ban nhân dân Phường' || item.ma_tru_so === 'UBND') {
              return { ...item, tenTruSo: 'ĐẢNG ỦY - HĐND - UBND - UBMTTQVN PHƯỜNG' };
            }
            return item;
          });
        }
      } catch (e) { /* fallback */ }
    }
    return ADMINISTRATIVE_HEADQUARTERS;
  });

  useEffect(() => {
    localStorage.setItem('mt_headquarters_data_v18', JSON.stringify(headquartersList));
  }, [headquartersList]);

  // --- Red Sites State ---
  const [redSitesList, setRedSitesList] = useState<RedSite[]>(() => {
    try {
      const version = localStorage.getItem('mt_red_asset_version');
      if (version === 'v2026_final') {
        const saved = localStorage.getItem('mt_red_sites_data_v8');
        if (saved) {
          const parsed: RedSite[] = JSON.parse(saved);
          const defaultMap = new Map(INITIAL_RED_SITES_DATA.map((s) => [s.id, s]));
          const updated = parsed.map((item) => {
            const def = defaultMap.get(item.id);
            if (def) {
              return {
                ...item,
                image: def.image || def.imageUrl,
                images: def.images || def.galleryImages,
                imageUrl: def.imageUrl,
                galleryImages: def.galleryImages
              };
            }
            return item;
          });
          const existingIds = new Set(updated.map((p) => p.id));
          const missingDefaults = INITIAL_RED_SITES_DATA.filter((item) => !existingIds.has(item.id));
          return [...updated, ...missingDefaults];
        }
      } else {
        localStorage.setItem('mt_red_asset_version', 'v2026_final');
        localStorage.setItem('mt_red_sites_data_v8', JSON.stringify(INITIAL_RED_SITES_DATA));
        return INITIAL_RED_SITES_DATA;
      }
    } catch (e) { /* fallback */ }
    return INITIAL_RED_SITES_DATA;
  });

  useEffect(() => {
    localStorage.setItem('mt_red_sites_data_v8', JSON.stringify(redSitesList));
  }, [redSitesList]);

  // --- Filter State ---
  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    selectedKhuPho: 'ALL',
    selectedChucDanh: 'ALL',
    selectedGender: 'ALL',
    onlyCapUy: false,
    selectedDoanThe: 'ALL',
    sortBy: 'stt',
  });

  // --- Modal States ---
  const [selectedPersonForCall, setSelectedPersonForCall] = useState<Personnel | null>(null);
  const [isAppsScriptModalOpen, setIsAppsScriptModalOpen] = useState(false);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [formModalMode, setFormModalMode] = useState<'PERSONNEL' | 'OTHER_FORCE'>('PERSONNEL');
  const [editingPersonnel, setEditingPersonnel] = useState<Personnel | null>(null);
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState(false);
  const [pendingAdminAction, setPendingAdminAction] = useState<{
    type: 'ADD_PERSONNEL' | 'ADD_OTHER_FORCE' | 'EDIT_PERSONNEL' | 'DELETE_PERSONNEL';
    target?: Personnel;
  } | null>(null);
  const [appToast, setAppToast] = useState<string | null>(null);

  const showAppToast = (msg: string) => {
    setAppToast(msg);
    setTimeout(() => setAppToast(null), 3200);
  };

  const existingForceNames = useMemo(() => {
    return Array.from(new Set(personnelList.filter(isOtherForce).map(getOtherForceName).filter(Boolean)));
  }, [personnelList]);

  const handleAddPersonnelClick = () => {
    if (checkIsAdmin()) {
      setEditingPersonnel(null);
      setFormModalMode('PERSONNEL');
      setIsFormModalOpen(true);
    } else {
      setPendingAdminAction({ type: 'ADD_PERSONNEL' });
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleAddOtherForceClick = () => {
    if (checkIsAdmin()) {
      setEditingPersonnel(null);
      setFormModalMode('OTHER_FORCE');
      setIsFormModalOpen(true);
    } else {
      setPendingAdminAction({ type: 'ADD_OTHER_FORCE' });
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleRequestEditPersonnel = (person: Personnel) => {
    setSelectedPersonForCall(null);
    if (checkIsAdmin()) {
      setEditingPersonnel(person);
      setFormModalMode(isOtherForce(person) ? 'OTHER_FORCE' : 'PERSONNEL');
      setIsFormModalOpen(true);
    } else {
      setPendingAdminAction({ type: 'EDIT_PERSONNEL', target: person });
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleRequestDeletePersonnel = (person: Personnel) => {
    setSelectedPersonForCall(null);
    if (checkIsAdmin()) {
      handleDeletePersonnel(person);
    } else {
      setPendingAdminAction({ type: 'DELETE_PERSONNEL', target: person });
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    const action = pendingAdminAction;
    setPendingAdminAction(null);
    if (!action || action.type === 'ADD_PERSONNEL') {
      setEditingPersonnel(null);
      setFormModalMode('PERSONNEL');
      setIsFormModalOpen(true);
    } else if (action.type === 'ADD_OTHER_FORCE') {
      setEditingPersonnel(null);
      setFormModalMode('OTHER_FORCE');
      setIsFormModalOpen(true);
    } else if (action.type === 'EDIT_PERSONNEL' && action.target) {
      setEditingPersonnel(action.target);
      setFormModalMode(isOtherForce(action.target) ? 'OTHER_FORCE' : 'PERSONNEL');
      setIsFormModalOpen(true);
    } else if (action.type === 'DELETE_PERSONNEL' && action.target) {
      handleDeletePersonnel(action.target);
    }
  };

  // --- Notification System States & Mechanism ---
  const [isNotificationGranted, setIsNotificationGranted] = useState<boolean>(() => {
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  });
  const [showNotificationBanner, setShowNotificationBanner] = useState(false);
  const [isSadChibi, setIsSadChibi] = useState(false);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [inAppNotifications, setInAppNotifications] = useState<InAppNotificationItem[]>(() => getInAppNotifications());
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(() => getUnreadNotificationCount());

  const refreshInAppNotifications = () => {
    setInAppNotifications(getInAppNotifications());
    setUnreadNotifCount(getUnreadNotificationCount());
  };

  const syncNotificationsFromCloud = async () => {
    const synced = await syncInAppNotificationsFromSupabase();
    setInAppNotifications(synced);
    setUnreadNotifCount(synced.filter(item => !item.read).length);
  };

  useEffect(() => {
    // Ghi nhận lượt truy cập & nhận diện thiết bị (Điện thoại / Máy tính, App PWA / Trình duyệt)
    trackAppOpenOncePerSession();

    // Đồng bộ danh sách thông báo thật từ Supabase ngay khi mở ứng dụng
    syncNotificationsFromCloud();

    // Lắng nghe Realtime bảng scheduled_notifications để máy tính & điện thoại tự cập nhật tức thì
    const unsubscribeRealtime = subscribeToScheduledNotificationsRealtime(() => {
      syncNotificationsFromCloud();
    });

    const handleNotifChange = () => refreshInAppNotifications();
    window.addEventListener('mttq_new_notification', handleNotifChange);
    window.addEventListener('mttq_notification_read_changed', handleNotifChange);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('mttq_notifications');
        bc.onmessage = () => refreshInAppNotifications();
      } catch {
        // ignore
      }
    }

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PUSH_RECEIVED' && event.data?.notification) {
        const n = event.data.notification;
        saveInAppNotification({
          id: String(n.id || `push-${Date.now()}`),
          tieu_de: n.tieu_de || n.title || 'Thông báo Mặt trận',
          noi_dung: n.noi_dung || n.body || '',
          dia_diem: n.dia_diem || '',
          thoi_gian_gui: n.thoi_gian_gui || '',
          created_at: n.created_at || new Date().toISOString(),
          type: 'URGENT',
        });
        playNotificationSound();
        syncNotificationsFromCloud();
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      unsubscribeRealtime();
      window.removeEventListener('mttq_new_notification', handleNotifChange);
      window.removeEventListener('mttq_notification_read_changed', handleNotifChange);
      if (bc) {
        try { bc.close(); } catch {}
      }
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, []);

  const handleTestLocalPush = async () => {
    playTingSound();
    const title = 'Thử nghiệm Web Push — MTTQ Phường Bình Tiên';
    const body = 'Hệ thống thông báo đẩy trên thiết bị này đang hoạt động bình thường!';
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: `test-push-${Date.now()}`,
            data: { url: '/' },
          });
          showAppToast('Đã gửi thông báo thử nghiệm thành công!');
          return;
        }
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(title, { body, icon: '/pwa-192x192.png' });
        showAppToast('Đã gửi thông báo thử nghiệm thành công!');
      }
    } catch (err) {
      console.warn('[Push] Lỗi gửi thử thông báo:', err);
      showAppToast('Không thể phát thông báo thử trên trình duyệt này.');
    }
  };

  // Trigger floating notification banner after 1.5 seconds if not dismissed
  useEffect(() => {
    const isDismissed = sessionStorage.getItem('mttq_notif_banner_dismissed');
    const isGranted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    if (!isDismissed && !isGranted) {
      const timer = setTimeout(() => {
        setShowNotificationBanner(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  // Play crisp "ting" chime using Web Audio API
  const playTingSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(987.77, ctx.currentTime); // B5 note
      osc.frequency.setValueAtTime(1318.51, ctx.currentTime + 0.08); // E6 note
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.8);
    } catch (e) {
      console.warn('Audio ting sound error:', e);
    }
  };

  // Auto-sync Push Subscription if permission is already granted & Start Background Scheduler
  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      registerPushSubscriber().catch(err => {
        console.warn('[Push] Auto-sync subscription error:', err);
      });
    }

    // Kích hoạt Bộ đếm tự động phát tức thì (Background Scheduler quét mỗi 15 - 30 giây)
    const stopScheduler = startNotificationBackgroundScheduler((notif) => {
      console.log('[App] Bộ đếm tự động phát tức thì đã kích hoạt thông báo:', notif.tieu_de);
    });

    return () => {
      if (stopScheduler) stopScheduler();
    };
  }, []);

  const handleEnableNotification = async () => {
    playTingSound();
    try {
      if (typeof Notification !== 'undefined') {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          setIsNotificationGranted(true);
          // Lưu đối tượng subscription vào bảng push_subscribers trên Supabase (chuẩn hóa endpoint và json)
          try {
            const res = await registerPushSubscriber();
            console.log('[Push] registerPushSubscriber hoàn tất:', res);
          } catch (regErr) {
            console.warn('[Push] Lỗi khi lưu mã thiết bị push_subscribers:', regErr);
          }
        }
      }
    } catch (e) {
      console.warn('Notification permission error:', e);
    }
    setShowNotificationBanner(false);
    sessionStorage.setItem('mttq_notif_banner_dismissed', 'true');
  };

  const handleDismissNotification = () => {
    setIsSadChibi(true);
    setTimeout(() => {
      setIsSadChibi(false);
      setShowNotificationBanner(false);
      sessionStorage.setItem('mttq_notif_banner_dismissed', 'true');
    }, 1800);
  };

  const [searchParams] = useSearchParams();
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // --- Initial Data Fetch from Supabase ---
  useEffect(() => {
    const loadAllData = async () => {
      setIsInitialLoading(true);
      try {
        // Fetch in parallel for better performance
        const [personnel, headquarters, redSites] = await Promise.all([
          fetchAllPersonnel(),
          fetchAllHeadquarters(),
          fetchAllRedSites()
        ]);

        if (personnel && personnel.length > 0) {
          setPersonnelList(personnel);
        }
        if (headquarters && headquarters.length > 0) {
          setHeadquartersList(headquarters);
        }
        if (redSites && redSites.length > 0) {
          setRedSitesList(redSites);
        }
      } catch (error) {
        console.error('[App] Lỗi khi đồng bộ dữ liệu từ Supabase:', error);
      } finally {
        setIsInitialLoading(false);
      }
    };

    loadAllData();
  }, []);

  // --- Deep Link Handling (?kp=...&nganh=...&tab=...) ---
  useEffect(() => {
    const kpParam = searchParams.get('kp');
    const nganhParam = searchParams.get('nganh');
    const tabParam = searchParams.get('tab');

    if (kpParam) {
      // kp=1 -> Khu phố 1
      const kpVal = /^\d+$/.test(kpParam) ? `Khu phố ${kpParam}` : kpParam;
      setFilters((prev) => ({ ...prev, selectedKhuPho: kpVal }));
      setActiveTab('LIST');
    }
    
    if (nganhParam) {
      setFilters((prev) => ({ ...prev, selectedDoanThe: nganhParam }));
      setActiveTab('LIST');
    }

    if (tabParam) {
      const upperTab = tabParam.toUpperCase();
      if (['LIST', 'FEEDBACK', 'RED_SITES', 'MAP', 'STATS'].includes(upperTab)) {
        setActiveTab(upperTab as TabType);
      }
    }
  }, [searchParams]);

  const handleImportExcel = (newPersonnel: Personnel[], mode: 'replace' | 'append') => {
    if (mode === 'replace') {
      setPersonnelList(newPersonnel);
    } else {
      setPersonnelList((prev) => [...prev, ...newPersonnel]);
    }
  };

  const handleResetToDefault = () => {
    setPersonnelList(INITIAL_PERSONNEL_DATA);
    localStorage.setItem('mt_personnel_data', JSON.stringify(INITIAL_PERSONNEL_DATA));
  };

  // Available Khu phố List - Chỉ hiển thị 18 khu phố, loại bỏ Ban Thường trực
  const availableKhuPhoList = useMemo(() => {
    const kpList: string[] = [];
    for (let i = 1; i <= 18; i++) {
      kpList.push(`Khu phố ${i}`);
    }
    return kpList;
  }, []);

  // Sync with Google Sheet Function
  const fetchFromGoogleSheet = async (urlToUse?: string) => {
    const targetUrl = urlToUse || syncStatus.webAppUrl;
    if (!targetUrl) return;

    setSyncStatus((prev) => ({ ...prev, isLoading: true, statusMessage: 'Đang tải từ Google Sheet...' }));

    try {
      const response = await fetch(targetUrl);
      const result = await response.json();

      if (result && Array.isArray(result.data) && result.data.length > 0) {
        setPersonnelList(result.data);
        const timeString = new Date().toLocaleTimeString('vi-VN');
        setSyncStatus({
          isConnected: true,
          webAppUrl: targetUrl,
          lastSynced: timeString,
          statusMessage: `Đã đồng bộ thành công lúc ${timeString}`,
          isLoading: false,
        });
      } else {
        setSyncStatus((prev) => ({
          ...prev,
          isLoading: false,
          statusMessage: 'Google Sheet rỗng hoặc dữ liệu chưa đúng cấu trúc.',
        }));
      }
    } catch (err) {
      console.error('Fetch Google Sheet error:', err);
      setSyncStatus((prev) => ({
        ...prev,
        isLoading: false,
        statusMessage: 'Lỗi kết nối. Vui lòng kiểm tra lại URL Apps Script.',
      }));
    }
  };

  // Sync on startup if URL exists
  useEffect(() => {
    if (syncStatus.webAppUrl) {
      fetchFromGoogleSheet();
    }
  }, []);

  const handleSaveAppsScriptUrl = (url: string) => {
    localStorage.setItem('mt_apps_script_url', url);
    setSyncStatus((prev) => ({ ...prev, webAppUrl: url, isConnected: true }));
    fetchFromGoogleSheet(url);
  };

  // Fast Client-Side Memoized Filtering Logic (tách sang module src/features/directory/directoryFilters.ts)
  const filteredPersonnelList = useMemo(
    () => filterAndSortPersonnel(personnelList, filters),
    [personnelList, filters]
  );

  // Handle Add/Edit Personnel
  const handleSavePersonnel = async (person: Personnel) => {
    let isUpdate = false;
    setPersonnelList((prev) => {
      const existsIndex = prev.findIndex((p) => p.id === person.id);
      if (existsIndex >= 0) {
        isUpdate = true;
        const updated = [...prev];
        updated[existsIndex] = person;
        return updated;
      } else {
        return [person, ...prev];
      }
    });

    // Đồng bộ trực tiếp lên Supabase bảng `danh-ba`
    try {
      const res = await savePersonnel(person);
      if (res.success && res.data?.id) {
        const savedId = String(res.data.id);
        setPersonnelList((prev) => prev.map((p) => (p.id === person.id ? { ...p, id: savedId } : p)));
        showAppToast(isUpdate ? `Đã cập nhật ${person.hoTen} lên Supabase!` : `Đã thêm ${person.hoTen} vào danh bạ Supabase!`);
      } else {
        showAppToast('Đã lưu cục bộ (chưa đồng bộ được máy chủ Supabase).');
      }
    } catch (e) {
      console.warn('Supabase savePersonnel error:', e);
    }

    // If connected to Apps Script, send POST
    if (syncStatus.webAppUrl) {
      fetch(syncStatus.webAppUrl, {
        method: 'POST',
        body: JSON.stringify({ action: isUpdate ? 'UPDATE' : 'ADD', data: person }),
      }).catch((e) => console.log('POST AppsScript error:', e));
    }
  };

  // Handle Delete Personnel
  const handleDeletePersonnel = async (person: Personnel) => {
    setPersonnelList((prev) => prev.filter((p) => p.id !== person.id));

    try {
      const ok = await deletePersonnel(person.id);
      if (ok) {
        showAppToast(`Đã xóa ${person.hoTen} khỏi danh bạ Supabase!`);
      }
    } catch (e) {
      console.warn('Supabase deletePersonnel error:', e);
    }

    if (syncStatus.webAppUrl) {
      fetch(syncStatus.webAppUrl, {
        method: 'POST',
        body: JSON.stringify({ action: 'DELETE', data: person }),
      }).catch((e) => console.log('Delete AppsScript error:', e));
    }
  };

  // Push all local personnel data to Google Sheet
  const handlePushAllToGoogleSheet = async () => {
    if (!syncStatus.webAppUrl) return;
    setSyncStatus((prev) => ({ ...prev, isLoading: true, statusMessage: 'Đang đẩy toàn bộ dữ liệu lên Google Sheet...' }));
    try {
      await fetch(syncStatus.webAppUrl, {
        method: 'POST',
        body: JSON.stringify({ action: 'SYNC_ALL', list: personnelList }),
      });
      const timeString = new Date().toLocaleTimeString('vi-VN');
      setSyncStatus((prev) => ({
        ...prev,
        isLoading: false,
        lastSynced: timeString,
        statusMessage: `Đã đồng bộ toàn bộ ${personnelList.length} nhân sự lên Google Sheet thành công!`,
      }));
    } catch (e) {
      setSyncStatus((prev) => ({ ...prev, isLoading: false, statusMessage: 'Lỗi kết nối tới Google Apps Script' }));
    }
  };

  // Export CSV Helper (tách sang module src/features/directory/directoryFilters.ts)
  const handleExportCSV = () => exportPersonnelToCsv(filteredPersonnelList);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-20 font-sans">
      
      {/* Official Government Header (Only shown in Directory/List view) */}
      {activeTab === 'LIST' && (
        <Header
          syncStatus={syncStatus}
          onOpenAppsScriptModal={() => setIsAppsScriptModalOpen(true)}
          onRefreshData={() => fetchFromGoogleSheet()}
          onOpenFeedback={() => setActiveTab('FEEDBACK')}
          onOpenNotification={() => {
            refreshInAppNotifications();
            setIsNotificationModalOpen(true);
          }}
          isNotificationGranted={isNotificationGranted}
          unreadCount={unreadNotifCount}
          totalPersonnel={personnelList.length}
          totalKhuPho={18}
        />
      )}

      {isInitialLoading && (
        <div className="bg-indigo-50 border-b border-indigo-100 py-2 px-4 flex items-center justify-center gap-3">
          <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin" />
          <span className="text-xs font-medium text-indigo-700">Đang đồng bộ dữ liệu từ hệ thống trung tâm...</span>
        </div>
      )}

      {/* Main Responsive Body Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-5">
        
        {/* Tab 1: Personnel Directory View (Module Danh bạ độc lập) */}
        {activeTab === 'LIST' && (
          <DirectorySection
            personnelList={personnelList}
            filteredPersonnelList={filteredPersonnelList}
            filters={filters}
            setFilters={setFilters}
            availableKhuPhoList={availableKhuPhoList}
            viewMode={viewMode}
            onAddOtherForceClick={handleAddOtherForceClick}
            onAddPersonnelClick={handleAddPersonnelClick}
            onSelectPerson={(p) => setSelectedPersonForCall(p)}
          />
        )}

        {/* Tab 2: Democratic Mailbox View (Module Hộp thư góp ý độc lập) */}
        {activeTab === 'FEEDBACK' && (
          <FeedbackSection onBackToList={() => setActiveTab('LIST')} />
        )}

        {/* Tab 3: Red Sites View (Module Địa chỉ đỏ độc lập) */}
        {(activeTab === 'RED_SITES' || activeTab === 'NEWS') && (
          <RedAddressesSection
            redSitesList={redSitesList}
            onAddRedSite={(newItem) => {
              setRedSitesList((prev) => [newItem, ...prev]);
              saveRedSite(newItem).catch((e) => console.warn('Supabase saveRedSite error:', e));
            }}
            onResetRedSites={() => setRedSitesList(INITIAL_RED_SITES_DATA)}
          />
        )}

        {/* Tab 4: Map & Headquarters View (Module Bản đồ độc lập) */}
        {activeTab === 'MAP' && (
          <MapSection
            headquartersList={headquartersList}
            redSitesList={redSitesList}
            selectedKhuPhoFilter={filters.selectedKhuPho}
            onUpdateHeadquarters={(updated) => setHeadquartersList(updated)}
            webAppUrl={syncStatus.webAppUrl}
          />
        )}

        {/* Tab 5: Tiện ích (Module Tiện ích độc lập) */}
        {activeTab === 'STATS' && (
          <UtilitiesSection
            personnelList={personnelList}
            headquartersList={headquartersList}
            redSitesList={redSitesList}
            onSelectKhuPho={(kp) => {
              setFilters((prev) => ({ ...prev, selectedKhuPho: kp }));
              setActiveTab('LIST');
            }}
            onNavigateToFeedback={() => setActiveTab('FEEDBACK')}
          />
        )}

      </main>

      {/* Floating Notification Permission Banner (Xin quyền thông báo sau 1.5s) */}
      {showNotificationBanner && (
        <div className="fixed top-4 left-3 right-3 sm:left-auto sm:right-6 sm:w-96 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-gradient-to-r from-red-950 via-red-900 to-amber-950 text-white p-4 rounded-2xl shadow-2xl border-2 border-amber-400/50 backdrop-blur-md">
            {isSadChibi ? (
              <div className="flex flex-col items-center justify-center py-3 px-2 text-center animate-in fade-in duration-300">
                <span className="text-5xl mb-2 animate-bounce select-none">🥺</span>
                <p className="text-xs sm:text-sm font-medium text-amber-100 leading-relaxed max-w-xs">
                  Dạ, vậy lát nữa Mặt trận xin phép nhắc lại cô/chú sau nhé!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-400 text-red-950 flex items-center justify-center shrink-0 shadow-md">
                    <Bell className="w-5 h-5 fill-red-950 animate-bounce" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-amber-300">
                      BẬT THÔNG BÁO MẶT TRẬN
                    </h4>
                    <p className="text-xs text-red-100/90 mt-0.5 leading-snug">
                      Nhận thông báo tức thời về lịch họp khẩn, công tác Mặt trận và tin tức mới nhất từ Ban Thường trực Phường Bình Tiên.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-red-800/60">
                  <button
                    onClick={handleDismissNotification}
                    className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold transition-colors"
                  >
                    LÁT NỮA
                  </button>
                  <button
                    onClick={handleEnableNotification}
                    className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-red-950 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md transition-all active:scale-95"
                  >
                    <span>BẬT NGAY</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Quick Call & Contact Modal */}
      <QuickCallModal
        personnel={selectedPersonForCall}
        onClose={() => setSelectedPersonForCall(null)}
        onNavigateToMap={(kp) => {
          setFilters((prev) => ({ ...prev, selectedKhuPho: kp }));
          setActiveTab('MAP');
        }}
        onEditPerson={handleRequestEditPersonnel}
        onDeletePerson={handleRequestDeletePersonnel}
      />

      {/* Google Sheet & Apps Script Modal */}
      <AppsScriptModal
        isOpen={isAppsScriptModalOpen}
        onClose={() => setIsAppsScriptModalOpen(false)}
        syncStatus={syncStatus}
        onSaveUrl={handleSaveAppsScriptUrl}
        onSyncNow={() => fetchFromGoogleSheet()}
        onPushAll={handlePushAllToGoogleSheet}
      />

      {/* Excel / CSV Import Modal */}
      <ExcelImportModal
        isOpen={isExcelModalOpen}
        onClose={() => setIsExcelModalOpen(false)}
        onImport={handleImportExcel}
        onResetToDefault={handleResetToDefault}
        currentCount={personnelList.length}
      />

      {/* Add/Edit Personnel & Other Force Modal */}
      <PersonnelFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingPersonnel(null);
        }}
        onSave={handleSavePersonnel}
        onDelete={handleDeletePersonnel}
        editingPersonnel={editingPersonnel}
        availableKhuPhoList={availableKhuPhoList}
        mode={formModalMode}
        existingForceNames={existingForceNames}
      />

      {/* Notification Inbox & Push Permission Modal */}
      <NotificationModal
        isOpen={isNotificationModalOpen}
        onClose={() => setIsNotificationModalOpen(false)}
        notifications={inAppNotifications}
        unreadCount={unreadNotifCount}
        onMarkAllAsRead={() => {
          markAllNotificationsAsRead();
          refreshInAppNotifications();
        }}
        onMarkItemAsRead={(id) => {
          const targetNotif = inAppNotifications.find((n) => String(n.id) === String(id));
          trackUsageEvent('schedule_read', id, targetNotif?.tieu_de || 'Thông báo Mặt trận');
          markNotificationAsRead(id);
          refreshInAppNotifications();
        }}
        isNotificationGranted={isNotificationGranted}
        onRequestPushPermission={handleEnableNotification}
        onTestLocalPush={handleTestLocalPush}
      />

      {/* Popup Xác thực Quản trị viên cho Thêm / Sửa / Xóa Cán Bộ & Lực lượng khác */}
      <AdminAuthGuardModal
        isOpen={isAdminAuthModalOpen}
        onClose={() => {
          setIsAdminAuthModalOpen(false);
          setPendingAdminAction(null);
        }}
        onSuccess={handleAdminAuthSuccess}
        actionType={pendingAdminAction?.type || 'ADD_PERSONNEL'}
        title="Khu vực dành riêng cho Quản trị viên"
      />

      {/* App Toast Notification */}
      {appToast && (
        <div className="fixed bottom-20 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-amber-200 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-amber-400/40 text-xs sm:text-sm font-semibold animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{appToast}</span>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        isConnected={syncStatus.isConnected}
      />

    </div>
  );
}
