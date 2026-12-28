import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  X,
  RefreshCw,
  Smartphone,
  Monitor,
  Globe,
  Download,
  Eye,
  FileText,
  CalendarDays,
  Bell,
  Clock,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import {
  fetchUsageAnalytics,
  fetchPushSubscriberDevices,
  UsageAnalyticsRow,
  PushSubscriberDeviceSummary,
} from '../services/analyticsService';

interface UsageAnalyticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES';
}

function formatDateTimeVi(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export const UsageAnalyticsModal: React.FC<UsageAnalyticsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'OVERVIEW',
}) => {
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'DOCUMENTS' | 'SCHEDULES'>(initialTab);
  const [events, setEvents] = useState<UsageAnalyticsRow[]>([]);
  const [pushDevices, setPushDevices] = useState<PushSubscriberDeviceSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [ev, subs] = await Promise.all([
        fetchUsageAnalytics(2000),
        fetchPushSubscriberDevices(),
      ]);
      setEvents(ev);
      setPushDevices(subs);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  // --- TỔNG HỢP 1: WEBAPP & THIẾT BỊ ---
  const overviewStats = useMemo(() => {
    const appOpens = events.filter((e) => e.event_type === 'app_open');
    const deviceMap = new Map<
      string,
      {
        deviceId: string;
        deviceType: string;
        installMode: string;
        browser: string;
        lastSeen: string;
        visits: number;
      }
    >();

    for (const ev of events) {
      const existing = deviceMap.get(ev.device_id);
      if (!existing) {
        deviceMap.set(ev.device_id, {
          deviceId: ev.device_id,
          deviceType: ev.device_type,
          installMode: ev.install_mode,
          browser: ev.browser,
          lastSeen: ev.created_at,
          visits: ev.event_type === 'app_open' ? 1 : 0,
        });
      } else {
        if (ev.event_type === 'app_open') existing.visits += 1;
        // Ưu tiên đánh dấu đã cài App nếu thiết bị từng mở ở chế độ PWA
        if (ev.install_mode === 'App đã cài (PWA)') {
          existing.installMode = 'App đã cài (PWA)';
        }
      }
    }

    const uniqueDevices = Array.from(deviceMap.values());
    const pwaDevices = uniqueDevices.filter((d) => d.installMode === 'App đã cài (PWA)');
    const browserDevices = uniqueDevices.filter((d) => d.installMode !== 'App đã cài (PWA)');

    const mobilePwa = pwaDevices.filter(
      (d) => d.deviceType.includes('Android') || d.deviceType.includes('iPhone')
    ).length;
    const desktopPwa = pwaDevices.length - mobilePwa;

    const byDeviceTypeMap: Record<string, { total: number; pwa: number; web: number }> = {};
    for (const d of uniqueDevices) {
      if (!byDeviceTypeMap[d.deviceType]) {
        byDeviceTypeMap[d.deviceType] = { total: 0, pwa: 0, web: 0 };
      }
      byDeviceTypeMap[d.deviceType].total++;
      if (d.installMode === 'App đã cài (PWA)') byDeviceTypeMap[d.deviceType].pwa++;
      else byDeviceTypeMap[d.deviceType].web++;
    }

    return {
      totalOpens: appOpens.length,
      uniqueCount: uniqueDevices.length,
      pwaCount: pwaDevices.length,
      browserCount: browserDevices.length,
      mobilePwa,
      desktopPwa,
      byDeviceType: Object.entries(byDeviceTypeMap).sort((a, b) => b[1].total - a[1].total),
      recentOpens: appOpens.slice(0, 50),
    };
  }, [events]);

  // --- TỔNG HỢP 2: VĂN BẢN / HƯỚNG DẪN ---
  const docStats = useMemo(() => {
    const docEvents = events.filter(
      (e) => e.event_type === 'doc_view' || e.event_type === 'doc_download'
    );
    const totalViews = docEvents.filter((e) => e.event_type === 'doc_view').length;
    const totalDownloads = docEvents.filter((e) => e.event_type === 'doc_download').length;

    const byDoc = new Map<
      string,
      {
        id: string;
        title: string;
        views: number;
        downloads: number;
        devices: Set<string>;
      }
    >();

    for (const ev of docEvents) {
      const id = ev.target_id || ev.target_title || 'khac';
      if (!byDoc.has(id)) {
        byDoc.set(id, {
          id,
          title: ev.target_title || id,
          views: 0,
          downloads: 0,
          devices: new Set(),
        });
      }
      const row = byDoc.get(id)!;
      if (ev.event_type === 'doc_view') row.views++;
      else row.downloads++;
      row.devices.add(ev.device_id);
    }

    const docSummaryList = Array.from(byDoc.values())
      .map((r) => ({ ...r, uniqueDevices: r.devices.size }))
      .sort((a, b) => b.views + b.downloads - (a.views + a.downloads));

    return {
      totalViews,
      totalDownloads,
      docSummaryList,
      recentEvents: docEvents.slice(0, 80),
    };
  }, [events]);

  // --- TỔNG HỢP 3: LỊCH HỌP & THÔNG BÁO ---
  const scheduleStats = useMemo(() => {
    const schedEvents = events.filter((e) => e.event_type === 'schedule_read');
    const uniqueDevicesAll = new Set(schedEvents.map((e) => e.device_id)).size;

    const bySched = new Map<
      string,
      {
        id: string;
        title: string;
        reads: number;
        devices: Set<string>;
        lastRead: string;
      }
    >();

    for (const ev of schedEvents) {
      const id = ev.target_id || ev.target_title || 'khac';
      if (!bySched.has(id)) {
        bySched.set(id, {
          id,
          title: ev.target_title || id,
          reads: 0,
          devices: new Set(),
          lastRead: ev.created_at,
        });
      }
      const row = bySched.get(id)!;
      row.reads++;
      row.devices.add(ev.device_id);
    }

    const summaryList = Array.from(bySched.values())
      .map((r) => ({ ...r, uniqueDevices: r.devices.size }))
      .sort((a, b) => b.reads - a.reads);

    return {
      totalReads: schedEvents.length,
      uniqueDevicesAll,
      summaryList,
      recentEvents: schedEvents.slice(0, 80),
    };
  }, [events]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5">
      <div className="bg-white rounded-3xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-800 via-blue-800 to-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight">
                THỐNG KÊ SỬ DỤNG WEBAPP & THIẾT BỊ
              </h3>
              <p className="text-xs text-blue-100">
                Theo dõi lượt cài App (Điện thoại / Máy tính), lượt xem-tải Văn bản & lượt đọc Lịch họp
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={isLoading}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              title="Tải lại số liệu mới nhất"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('OVERVIEW')}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'OVERVIEW'
                ? 'border-indigo-700 text-indigo-800 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            WebApp & Thiết bị ({overviewStats.uniqueCount})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('DOCUMENTS')}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'DOCUMENTS'
                ? 'border-emerald-700 text-emerald-800 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            Văn bản ({docStats.totalViews} xem · {docStats.totalDownloads} tải)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SCHEDULES')}
            className={`px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-t-xl border-b-2 transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === 'SCHEDULES'
                ? 'border-red-700 text-red-800 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            Lịch họp & Thông báo ({scheduleStats.totalReads} lượt đọc)
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {isLoading ? (
            <div className="py-16 text-center text-slate-500 space-y-2">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600" />
              <p className="text-sm font-medium">Đang tổng hợp số liệu từ Supabase...</p>
            </div>
          ) : activeTab === 'OVERVIEW' ? (
            <>
              {/* 4 Thẻ chỉ số tổng quan */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[11px] font-bold text-indigo-700 uppercase">Tổng lượt truy cập</div>
                  <div className="text-2xl font-black text-indigo-950 mt-1">{overviewStats.totalOpens}</div>
                  <div className="text-[11px] text-indigo-700 mt-0.5">{overviewStats.uniqueCount} thiết bị khác nhau</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold text-emerald-700 uppercase">Đã cài App (PWA)</div>
                  <div className="text-2xl font-black text-emerald-950 mt-1">{overviewStats.pwaCount}</div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    {overviewStats.mobilePwa} Điện thoại · {overviewStats.desktopPwa} Máy tính
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] font-bold text-amber-800 uppercase">Mở trình duyệt web</div>
                  <div className="text-2xl font-black text-amber-950 mt-1">{overviewStats.browserCount}</div>
                  <div className="text-[11px] text-amber-800 mt-0.5">Chrome / Safari / Zalo</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                  <div className="text-[11px] font-bold text-rose-700 uppercase">Bật nhận Web Push</div>
                  <div className="text-2xl font-black text-rose-950 mt-1">{pushDevices.length}</div>
                  <div className="text-[11px] text-rose-700 mt-0.5">Trong bảng push_subscribers</div>
                </div>
              </div>

              {/* Phân loại thiết bị */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  Phân loại thiết bị đã truy cập (Điện thoại / Máy tính & Cài App)
                </h4>
                {overviewStats.byDeviceType.length === 0 ? (
                  <p className="text-xs text-slate-400">Chưa có dữ liệu thiết bị nào được ghi nhận.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {overviewStats.byDeviceType.map(([type, counts]) => (
                      <div
                        key={type}
                        className="p-3 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5">
                          {type.includes('Máy tính') ? (
                            <Monitor className="w-5 h-5 text-blue-600 shrink-0" />
                          ) : (
                            <Smartphone className="w-5 h-5 text-emerald-600 shrink-0" />
                          )}
                          <div>
                            <div className="text-sm font-bold text-slate-900">{type}</div>
                            <div className="text-[11px] text-slate-500">
                              App đã cài: <strong className="text-emerald-700">{counts.pwa}</strong> · Trình duyệt:{' '}
                              <strong className="text-amber-700">{counts.web}</strong>
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 text-sm font-black">
                          {counts.total}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Danh sách thiết bị đăng ký Web Push */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Bell className="w-4 h-4 text-rose-600" />
                  Danh sách thiết bị nhận thông báo đẩy ({pushDevices.length})
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Mã máy</th>
                        <th className="px-3 py-2.5">Loại thiết bị</th>
                        <th className="px-3 py-2.5">Chế độ mở</th>
                        <th className="px-3 py-2.5">Trình duyệt</th>
                        <th className="px-3 py-2.5">Ngày đăng ký</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {pushDevices.map((d) => (
                        <tr key={d.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono font-bold text-slate-700">{d.deviceId}</td>
                          <td className="px-3 py-2 font-semibold text-slate-900">{d.deviceType}</td>
                          <td className="px-3 py-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                d.installMode.includes('App')
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {d.installMode}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-600">{d.browser}</td>
                          <td className="px-3 py-2 text-slate-500">{formatDateTimeVi(d.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Nhật ký truy cập gần đây */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-blue-600" />
                  Nhật ký mở WebApp gần đây ({overviewStats.recentOpens.length})
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Thời gian</th>
                        <th className="px-3 py-2.5">Mã máy</th>
                        <th className="px-3 py-2.5">Loại thiết bị</th>
                        <th className="px-3 py-2.5">Chế độ</th>
                        <th className="px-3 py-2.5">Trình duyệt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {overviewStats.recentOpens.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3 py-6 text-center text-slate-400">
                            Chưa có lượt truy cập nào được ghi nhận.
                          </td>
                        </tr>
                      ) : (
                        overviewStats.recentOpens.map((ev) => (
                          <tr key={ev.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                              {formatDateTimeVi(ev.created_at)}
                            </td>
                            <td className="px-3 py-2 font-mono font-bold text-indigo-700">{ev.device_id}</td>
                            <td className="px-3 py-2 font-semibold text-slate-900">{ev.device_type}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  ev.install_mode.includes('App')
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-50 text-amber-800'
                                }`}
                              >
                                {ev.install_mode}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-600">{ev.browser}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : activeTab === 'DOCUMENTS' ? (
            <>
              {/* Tổng hợp Văn bản */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] font-bold text-emerald-700 uppercase">Tổng lượt Xem văn bản</div>
                  <div className="text-2xl font-black text-emerald-950 mt-1">{docStats.totalViews}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
                  <div className="text-[11px] font-bold text-blue-700 uppercase">Tổng lượt Tải về</div>
                  <div className="text-2xl font-black text-blue-950 mt-1">{docStats.totalDownloads}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-bold text-slate-600 uppercase">Số văn bản có tương tác</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">{docStats.docSummaryList.length}</div>
                </div>
              </div>

              {/* Bảng tổng hợp theo từng văn bản */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Thống kê theo từng văn bản
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Tên văn bản</th>
                        <th className="px-3 py-2.5 text-center">Lượt Xem</th>
                        <th className="px-3 py-2.5 text-center">Lượt Tải</th>
                        <th className="px-3 py-2.5 text-center">Số thiết bị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {docStats.docSummaryList.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                            Chưa có lượt xem hoặc tải văn bản nào.
                          </td>
                        </tr>
                      ) : (
                        docStats.docSummaryList.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 font-semibold text-slate-900">{d.title}</td>
                            <td className="px-3 py-2.5 text-center font-bold text-emerald-700">{d.views}</td>
                            <td className="px-3 py-2.5 text-center font-bold text-blue-700">{d.downloads}</td>
                            <td className="px-3 py-2.5 text-center font-bold text-slate-700">{d.uniqueDevices}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Nhật ký chi tiết máy nào Xem / Tải */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Chi tiết thiết bị Xem / Tải văn bản (mới nhất)
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Thời gian</th>
                        <th className="px-3 py-2.5">Hành động</th>
                        <th className="px-3 py-2.5">Văn bản</th>
                        <th className="px-3 py-2.5">Thiết bị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {docStats.recentEvents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                            Chưa có nhật ký chi tiết.
                          </td>
                        </tr>
                      ) : (
                        docStats.recentEvents.map((ev) => (
                          <tr key={ev.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                              {formatDateTimeVi(ev.created_at)}
                            </td>
                            <td className="px-3 py-2">
                              {ev.event_type === 'doc_download' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                                  <Download className="w-3 h-3" /> Tải về
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  <Eye className="w-3 h-3" /> Xem
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900 max-w-xs truncate">
                              {ev.target_title}
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              <span className="font-mono font-bold text-indigo-700">{ev.device_id}</span> ·{' '}
                              {ev.device_type} ({ev.install_mode})
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Tổng hợp Lịch họp & Thông báo */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200">
                  <div className="text-[11px] font-bold text-red-700 uppercase">Tổng lượt đọc Lịch họp</div>
                  <div className="text-2xl font-black text-red-950 mt-1">{scheduleStats.totalReads}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                  <div className="text-[11px] font-bold text-indigo-700 uppercase">Số thiết bị đã đọc</div>
                  <div className="text-2xl font-black text-indigo-950 mt-1">{scheduleStats.uniqueDevicesAll}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-1">
                  <div className="text-[11px] font-bold text-slate-600 uppercase">Số lịch họp có lượt đọc</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">{scheduleStats.summaryList.length}</div>
                </div>
              </div>

              {/* Tổng hợp theo từng lịch họp */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Số thiết bị đã đọc theo từng Lịch họp / Thông báo
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Tiêu đề Lịch họp / Thông báo</th>
                        <th className="px-3 py-2.5 text-center">Thiết bị đã đọc</th>
                        <th className="px-3 py-2.5 text-center">Tổng lượt bấm xem</th>
                        <th className="px-3 py-2.5">Lần đọc gần nhất</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {scheduleStats.summaryList.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                            Chưa có lượt đọc lịch họp / thông báo nào.
                          </td>
                        </tr>
                      ) : (
                        scheduleStats.summaryList.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2.5 font-semibold text-slate-900">{s.title}</td>
                            <td className="px-3 py-2.5 text-center font-black text-red-700">{s.uniqueDevices}</td>
                            <td className="px-3 py-2.5 text-center font-bold text-slate-700">{s.reads}</td>
                            <td className="px-3 py-2.5 text-slate-500">{formatDateTimeVi(s.lastRead)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Nhật ký chi tiết thiết bị đã đọc lịch */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Chi tiết thiết bị đã đọc Lịch họp / Thông báo
                </h4>
                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 font-bold">
                      <tr>
                        <th className="px-3 py-2.5">Thời điểm đọc</th>
                        <th className="px-3 py-2.5">Lịch họp / Thông báo</th>
                        <th className="px-3 py-2.5">Thiết bị</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {scheduleStats.recentEvents.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-3 py-6 text-center text-slate-400">
                            Chưa có nhật ký đọc chi tiết.
                          </td>
                        </tr>
                      ) : (
                        scheduleStats.recentEvents.map((ev) => (
                          <tr key={ev.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                              <Clock className="w-3 h-3 inline mr-1 text-slate-400" />
                              {formatDateTimeVi(ev.created_at)}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900 max-w-xs truncate">
                              {ev.target_title}
                            </td>
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
                              <span className="font-mono font-bold text-indigo-700">{ev.device_id}</span> ·{' '}
                              {ev.device_type} ({ev.install_mode})
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
