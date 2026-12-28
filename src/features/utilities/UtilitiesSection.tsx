/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - GIAO DIỆN CHÍNH & ĐIỀU PHỐI 5 TIỆN ÍCH (UTILITIES SECTION)
 * ==============================================================================
 * Tách riêng hoàn toàn từ UtilitiesView.tsx (3.106 dòng) sang kiến trúc Modular.
 * Giữ nguyên 100% 5 tiện ích con, Bình dân học vụ số, cơ chế khóa/bảo trì,
 * Thư viện Văn bản (tự đọc PDF/Word/OCR Local + Supabase Storage ≤ 15MB + đếm Xem/Tải)
 * và Bảng Thống kê truy cập WebApp & thiết bị bên trong Thẻ 1.
 */

import React, { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, ChevronRight, Lock } from 'lucide-react';
import { Headquarters, Personnel, RedSite } from '../../types';
import {
  OfficialDocument,
  fetchDocuments,
  fetchScheduledNotifications,
  getLocalDocuments,
} from '../../services';
import { OverviewView } from '../../components/OverviewView';
import { ScheduleManagement } from '../../components/ScheduleManagement';
import { CitizenFeedbackPanel } from '../../components/CitizenFeedbackPanel';
import { HardshipSupportPanel } from '../../components/HardshipSupportPanel';
import { UsageAnalyticsModal } from '../../components/UsageAnalyticsModal';
import { AdminAuthGuardModal, checkIsAdmin } from '../../components/AdminAuthGuardModal';
import {
  LockedNoticeInfo,
  SESSION_ACTIVE_UTILITY_KEY,
  UtilitiesLockConfig,
  UtilityTabKey,
  getInitialLockConfig,
  saveLockConfig,
} from './utilitiesConfig';
import { UtilitiesBreadcrumb, UtilitiesMenuGrid } from './UtilitiesMenuGrid';
import { DocumentLibraryPanel } from './DocumentLibraryPanel';
import { LockedNoticeModal, UtilitiesLockControlModal } from './UtilitiesAdminModals';

export interface UtilitiesSectionProps {
  personnelList: Personnel[];
  headquartersList: Headquarters[];
  redSitesList: RedSite[];
  onSelectKhuPho?: (kp: string) => void;
  onNavigateToFeedback?: () => void;
}

export const UtilitiesSection: React.FC<UtilitiesSectionProps> = ({
  personnelList,
  headquartersList,
  redSitesList,
  onSelectKhuPho,
}) => {
  // Tab con đang mở (null = màn hình lưới 5 thẻ tiện ích)
  const [activeUtilityTab, setActiveUtilityTab] = useState<UtilityTabKey | null>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_ACTIVE_UTILITY_KEY);
      if (
        saved === 'THONG_KE' ||
        saved === 'LICH_CONG_TAC' ||
        saved === 'VAN_BAN' ||
        saved === 'Y_KIEN' ||
        saved === 'HO_TRO_KHO_KHAN'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return null;
  });

  useEffect(() => {
    try {
      if (activeUtilityTab) {
        sessionStorage.setItem(SESSION_ACTIVE_UTILITY_KEY, activeUtilityTab);
      } else {
        sessionStorage.removeItem(SESSION_ACTIVE_UTILITY_KEY);
      }
    } catch {
      // ignore
    }
  }, [activeUtilityTab]);

  // Trạng thái hiệu ứng, khóa/bảo trì tiện ích & Toast
  const [shakingCard, setShakingCard] = useState<string | null>(null);
  const [lockConfig, setLockConfig] = useState<UtilitiesLockConfig>(getInitialLockConfig);
  const [isToggleModalOpen, setIsToggleModalOpen] = useState(false);
  const [lockedNoticeModal, setLockedNoticeModal] = useState<LockedNoticeInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Số lượng văn bản & cuộc họp để hiển thị trên huy hiệu thẻ
  const [documents, setDocuments] = useState<OfficialDocument[]>(() => getLocalDocuments());
  const [isFetchingDocs, setIsFetchingDocs] = useState(false);
  const [meetingsCount, setMeetingsCount] = useState<number>(4);

  // Modal Thống kê truy cập WebApp & Xác thực Quản trị dùng chung
  const [isUsageAnalyticsOpen, setIsUsageAnalyticsOpen] = useState(false);
  const [analyticsInitialTab, setAnalyticsInitialTab] = useState<
    'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES'
  >('OVERVIEW');
  const [pendingAdminGoal, setPendingAdminGoal] = useState<'ANALYTICS' | 'LOCK_CONTROL' | null>(
    null
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Tải danh sách văn bản & số lịch họp thực tế từ Supabase
  useEffect(() => {
    let isMounted = true;
    setIsFetchingDocs(true);
    fetchDocuments()
      .then((data) => {
        if (isMounted && Array.isArray(data)) {
          setDocuments(data);
        }
      })
      .catch((err) => console.warn('[UtilitiesSection] Lỗi tải danh mục văn bản:', err))
      .finally(() => {
        if (isMounted) setIsFetchingDocs(false);
      });

    fetchScheduledNotifications()
      .then((notifs) => {
        if (isMounted && Array.isArray(notifs) && notifs.length > 0) {
          setMeetingsCount(notifs.length);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const handleOpenUsageAnalytics = (tab: 'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES' = 'OVERVIEW') => {
    setAnalyticsInitialTab(tab);
    if (checkIsAdmin()) {
      setIsUsageAnalyticsOpen(true);
    } else {
      setPendingAdminGoal('ANALYTICS');
    }
  };

  const handleOpenToggleAdmin = () => {
    if (checkIsAdmin()) {
      setIsToggleModalOpen(true);
    } else {
      setPendingAdminGoal('LOCK_CONTROL');
    }
  };

  const handleToggleUtility = (key: keyof UtilitiesLockConfig) => {
    setLockConfig((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveLockConfig(next);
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

  const handleSetAllUtilities = (enable: boolean) => {
    const next: UtilitiesLockConfig = {
      lichCongTac: enable,
      vanBan: enable,
      yKien: enable,
    };
    setLockConfig(next);
    saveLockConfig(next);
    showToast(`Đã ${enable ? 'BẬT TẤT CẢ' : 'KHÓA TẤT CẢ'} 3 chức năng tiện ích!`);
  };

  const handleCardClick = (cardKey: UtilityTabKey) => {
    if (cardKey === 'LICH_CONG_TAC' && !lockConfig.lichCongTac) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Lịch công tác',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.',
      });
      showToast('Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.');
      return;
    }

    if (cardKey === 'VAN_BAN' && !lockConfig.vanBan) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Văn bản / Hướng dẫn',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.',
      });
      showToast('Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.');
      return;
    }

    if (cardKey === 'Y_KIEN' && !lockConfig.yKien) {
      setShakingCard(cardKey);
      setTimeout(() => setShakingCard(null), 400);
      setLockedNoticeModal({
        title: 'Tiếp nhận ý kiến Nhân dân',
        desc: 'Chức năng đang tạm đóng để bảo trì, vui lòng quay lại sau.',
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

  return (
    <div className="space-y-4 pb-16 relative">
      {/* Toast thông báo nổi */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-amber-200 px-4 py-2.5 rounded-2xl shadow-xl border border-amber-400/40 text-xs font-bold flex items-center gap-2 animate-in fade-in slide-in-from-top-2 max-w-[90vw]">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. MÀN HÌNH DANH MỤC 5 THẺ TIỆN ÍCH */}
      {activeUtilityTab === null && (
        <UtilitiesMenuGrid
          lockConfig={lockConfig}
          shakingCard={shakingCard}
          meetingsCount={meetingsCount}
          documentsCount={documents.length}
          onCardClick={handleCardClick}
        />
      )}

      {/* 2. THANH ĐIỀU HƯỚNG QUAY LẠI KHI ĐANG MỞ 1 TIỆN ÍCH */}
      {activeUtilityTab !== null && (
        <UtilitiesBreadcrumb
          activeUtilityTab={activeUtilityTab}
          onBackToMenu={() => setActiveUtilityTab(null)}
        />
      )}

      {/* 3. NỘI DUNG TỪNG TIỆN ÍCH CON */}
      {/* THẺ 1: THỐNG KÊ (BẢNG THỐNG KÊ TRUY CẬP QUẢN TRỊ + OVERVIEW 18 KHU PHỐ) */}
      {activeUtilityTab === 'THONG_KE' && (
        <div className="mt-2 pt-2 border-t border-slate-200 space-y-4 animate-in fade-in duration-300">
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
                  Xem số máy cài App (Android / iPhone / Máy tính), lượt xem-tải Văn bản và lượt
                  đọc Lịch họp.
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

      {/* THẺ 2: LỊCH HỌP & CÔNG TÁC MẶT TRẬN */}
      {activeUtilityTab === 'LICH_CONG_TAC' && (
        <ScheduleManagement onShowToast={showToast} />
      )}

      {/* THẺ 3: THƯ VIỆN VĂN BẢN / HƯỚNG DẪN CÔNG TÁC */}
      {activeUtilityTab === 'VAN_BAN' && (
        <DocumentLibraryPanel
          documents={documents}
          isFetchingDocs={isFetchingDocs}
          onDocumentsChange={setDocuments}
          onShowToast={showToast}
          onOpenDocumentAnalytics={() => handleOpenUsageAnalytics('DOCUMENTS')}
        />
      )}

      {/* THẺ 4: TIẾP NHẬN Ý KIẾN NHÂN DÂN */}
      {activeUtilityTab === 'Y_KIEN' && <CitizenFeedbackPanel onShowToast={showToast} />}

      {/* THẺ 5: ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT */}
      {activeUtilityTab === 'HO_TRO_KHO_KHAN' && (
        <HardshipSupportPanel onShowToast={showToast} />
      )}

      {/* MODAL QUẢN TRỊ BẬT/KHÓA TIỆN ÍCH */}
      <UtilitiesLockControlModal
        isOpen={isToggleModalOpen}
        lockConfig={lockConfig}
        onToggleUtility={handleToggleUtility}
        onSetAllUtilities={handleSetAllUtilities}
        onClose={() => setIsToggleModalOpen(false)}
      />

      {/* MODAL THÔNG BÁO BẢO TRÌ */}
      <LockedNoticeModal
        notice={lockedNoticeModal}
        onClose={() => setLockedNoticeModal(null)}
        onOpenAdminUnlock={handleOpenToggleAdmin}
      />

      {/* MODAL XÁC THỰC QUẢN TRỊ DÙNG CHUNG CHO THỐNG KÊ / KHÓA TIỆN ÍCH */}
      <AdminAuthGuardModal
        isOpen={pendingAdminGoal !== null}
        onClose={() => setPendingAdminGoal(null)}
        onSuccess={() => {
          const goal = pendingAdminGoal;
          setPendingAdminGoal(null);
          if (goal === 'ANALYTICS') {
            setIsUsageAnalyticsOpen(true);
          } else if (goal === 'LOCK_CONTROL') {
            setIsToggleModalOpen(true);
          }
        }}
        title={
          pendingAdminGoal === 'LOCK_CONTROL'
            ? 'Xác thực Quản trị Bật / Khóa Tiện ích'
            : 'Thống kê truy cập WebApp & Thiết bị'
        }
      />

      {/* MODAL THỐNG KÊ SỬ DỤNG WEBAPP, VĂN BẢN & LỊCH HỌP */}
      <UsageAnalyticsModal
        isOpen={isUsageAnalyticsOpen}
        onClose={() => setIsUsageAnalyticsOpen(false)}
        initialTab={analyticsInitialTab}
      />
    </div>
  );
};
