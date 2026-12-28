/**
 * ==============================================================================
 * MODULE ĐỊA CHỈ ĐỎ - GIAO DIỆN CHÍNH (RED ADDRESSES SECTION)
 * ==============================================================================
 * Tách riêng hoàn toàn từ RedAddressesView.tsx sang kiến trúc Modular.
 * Giữ nguyên 100% giao diện banner, lưới thẻ, nút Khôi phục / Thêm Địa chỉ đỏ,
 * xác thực AdminAuthGuardModal, Toast và kết nối dữ liệu Supabase hiện có.
 */

import React, { useState, useEffect } from 'react';
import { Landmark, RotateCcw, Plus, CheckCircle2 } from 'lucide-react';
import { RedSite } from '../../types';
import { RED_ADDRESSES_DATA } from '../../data/redAddressesData';
import { AdminAuthGuardModal, checkIsAdmin } from '../../components/AdminAuthGuardModal';
import {
  DEFAULT_NEW_RED_SITE_FORM,
  NewRedSiteFormData,
  RED_ASSET_VERSION,
  RED_ASSET_VERSION_KEY,
  RED_SITES_CACHE_KEY,
} from './redAddressData';
import { buildRedSiteFromForm } from './redAddressHelpers';
import { RedAddressCard } from './RedAddressCard';
import { RedAddressDetailModal } from './RedAddressDetailModal';
import { AddRedAddressModal } from './AddRedAddressModal';

export interface RedAddressesSectionProps {
  redSitesList: RedSite[];
  onAddRedSite?: (newItem: RedSite) => void;
  onResetRedSites?: () => void;
}

export const RedAddressesSection: React.FC<RedAddressesSectionProps> = ({
  redSitesList,
  onAddRedSite,
  onResetRedSites,
}) => {
  // Đảm bảo không ghi đè dữ liệu Địa chỉ đỏ đã tải từ Supabase
  useEffect(() => {
    try {
      const storedVersion = localStorage.getItem(RED_ASSET_VERSION_KEY);
      if (storedVersion !== RED_ASSET_VERSION) {
        localStorage.setItem(RED_ASSET_VERSION_KEY, RED_ASSET_VERSION);
      }
    } catch (e) {
      console.error('Error verifying RED_ASSET_VERSION:', e);
    }
  }, []);

  // Modal state for viewing details
  const [selectedSiteForPopup, setSelectedSiteForPopup] = useState<RedSite | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<'OVERVIEW' | 'GALLERY'>('OVERVIEW');
  const [showAddModal, setShowAddModal] = useState(false);

  // Admin Auth Guard states
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState(false);
  const [adminAuthAction, setAdminAuthAction] = useState<'ADD_RED_SITE' | 'RESET_RED_SITES'>(
    'ADD_RED_SITE'
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form state for new red site
  const [newSiteForm, setNewSiteForm] = useState<NewRedSiteFormData>({
    ...DEFAULT_NEW_RED_SITE_FORM,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const executeResetSites = () => {
    if (!checkIsAdmin()) {
      setAdminAuthAction('RESET_RED_SITES');
      setIsAdminAuthModalOpen(true);
      showToast('Bạn cần đăng nhập quyền Quản trị viên để khôi phục di tích!');
      return;
    }
    if (!onResetRedSites) return;
    try {
      localStorage.setItem(RED_SITES_CACHE_KEY, JSON.stringify(RED_ADDRESSES_DATA));
    } catch (e) {
      console.error(e);
    }
    onResetRedSites();
    showToast('Đã khôi phục thành công danh sách Địa chỉ đỏ lịch sử!');
  };

  const handleAddSiteClick = () => {
    if (checkIsAdmin()) {
      setShowAddModal(true);
    } else {
      setAdminAuthAction('ADD_RED_SITE');
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleResetSitesClick = () => {
    if (checkIsAdmin()) {
      executeResetSites();
    } else {
      setAdminAuthAction('RESET_RED_SITES');
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    if (adminAuthAction === 'ADD_RED_SITE') {
      setShowAddModal(true);
    } else if (adminAuthAction === 'RESET_RED_SITES') {
      executeResetSites();
    }
  };

  const handleOpenPopup = (site: RedSite, defaultTab: 'OVERVIEW' | 'GALLERY' = 'OVERVIEW') => {
    setSelectedSiteForPopup(site);
    setModalInitialTab(defaultTab);
  };

  const handleCreateSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) {
      setShowAddModal(false);
      setAdminAuthAction('ADD_RED_SITE');
      setIsAdminAuthModalOpen(true);
      showToast('Bạn cần đăng nhập quyền Quản trị viên để thêm Địa chỉ đỏ mới!');
      return;
    }

    const created = buildRedSiteFromForm(newSiteForm);
    if (!created) return;

    if (onAddRedSite) {
      onAddRedSite(created);
    }
    setShowAddModal(false);
    setNewSiteForm({ ...DEFAULT_NEW_RED_SITE_FORM });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 my-2 pb-12 px-2 sm:px-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-br from-red-950 via-red-900 to-amber-950 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-amber-500/30 relative overflow-hidden">
        <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Top Title & Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-amber-400/20 rounded-xl text-amber-300 border border-amber-400/30 shrink-0">
              <Landmark className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-amber-300 bg-red-950/80 px-2 py-0.5 rounded-md border border-amber-400/30 whitespace-nowrap">
                  Hành trình Lịch sử
                </span>
              </div>
              <h2 className="text-sm sm:text-base md:text-xl font-black text-amber-100 uppercase tracking-tight mt-0.5 whitespace-nowrap">
                ĐỊA CHỈ ĐỎ &amp; DI TÍCH LỊCH SỬ
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onResetRedSites && (
              <button
                type="button"
                onClick={handleResetSitesClick}
                className="px-3 py-2 bg-red-950/80 hover:bg-red-900 text-amber-200 font-bold text-xs uppercase tracking-wider rounded-xl border border-amber-500/30 flex items-center justify-center gap-1.5 transition-all active:scale-95 shrink-0 cursor-pointer shadow-xs"
                title="Khôi phục Di tích Mặc định"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap">KHÔI PHỤC</span>
              </button>
            )}
            {onAddRedSite && (
              <button
                type="button"
                onClick={handleAddSiteClick}
                className="flex-1 sm:flex-none px-3.5 py-2 bg-amber-400 hover:bg-amber-300 text-red-950 font-bold text-xs uppercase tracking-wider rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">THÊM ĐỊA CHỈ ĐỎ</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GRID OF RED SITES - DISPLAY ALL SITES DIRECTLY */}
      <div className="space-y-3">
        {redSitesList.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl text-center border border-slate-200 space-y-2">
            <Landmark className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">
              Chưa có Địa chỉ đỏ nào trong danh sách.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {redSitesList.map((site) => (
              <RedAddressCard key={site.id} site={site} onOpenDetail={handleOpenPopup} />
            ))}
          </div>
        )}
      </div>

      {/* MODAL CHI TIẾT ĐỊA CHỈ ĐỎ */}
      <RedAddressDetailModal
        site={selectedSiteForPopup}
        initialTab={modalInitialTab}
        onClose={() => setSelectedSiteForPopup(null)}
      />

      {/* MODAL THÊM ĐỊA CHỈ ĐỎ MỚI (Khóa chặt bằng quyền Admin) */}
      <AddRedAddressModal
        isOpen={showAddModal && checkIsAdmin()}
        form={newSiteForm}
        onChangeForm={setNewSiteForm}
        onSubmit={handleCreateSite}
        onClose={() => setShowAddModal(false)}
      />

      {/* POPUP XÁC THỰC QUẢN TRỊ VIÊN CHO THÊM ĐỊA CHỈ ĐỎ / KHÔI PHỤC */}
      <AdminAuthGuardModal
        isOpen={isAdminAuthModalOpen}
        onClose={() => setIsAdminAuthModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
        actionType={adminAuthAction}
        title={
          adminAuthAction === 'ADD_RED_SITE'
            ? 'Xác thực Thêm Địa Chỉ Đỏ'
            : 'Xác thực Khôi Phục Di Tích'
        }
      />

      {/* TOAST THÔNG BÁO HOÀN TẤT HÀNH ĐỘNG */}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-amber-200 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 border border-amber-400/40 text-xs sm:text-sm font-semibold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
