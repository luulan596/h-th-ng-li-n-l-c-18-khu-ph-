/**
 * ==============================================================================
 * MÀN HÌNH TAB 5: TỔNG QUAN & THỐNG KÊ (OVERVIEW VIEW)
 * ==============================================================================
 * Bảng điều khiển phân tích số liệu tổng hợp về nhân sự Mặt trận 18 Khu phố:
 * - Cơ cấu chức danh (Thường trực, Trưởng ban, Phó ban, Thành viên)
 * - Cơ cấu độ tuổi và giới tính (Tỷ lệ Nam/Nữ, nhóm tuổi)
 * - Tỷ lệ Đảng viên / Đại diện Cấp ủy Chi bộ
 * - Cơ cấu tổ chức đoàn thể kiêm nhiệm (Phụ nữ, Cựu chiến binh, Đoàn Thanh niên,...)
 * - Danh sách tiến độ kiện toàn 18 Khu phố
 */

import React, { useMemo } from 'react';
import { Personnel, Headquarters, RedSite } from '../types';
import {
  isBanThuongTruc,
  isChuyenVien,
  isKeyLeader,
  isDeputyLeader,
  isPartyOfficial,
  isThanhVien,
  isBiThuChiBo,
  isCanhSatKhuVuc,
  isExtendedContact,
  isBanCTMTKhuPho,
  removeVietnameseTones,
} from '../utils/helpers';
import { 
  Users, 
  Award, 
  Shield, 
  UserCheck, 
  Star, 
  Landmark, 
  Building2, 
  CheckCircle2, 
  AlertCircle, 
  TrendingUp,
  PieChart as PieIcon,
  BarChart3,
  MapPin
} from 'lucide-react';

interface OverviewViewProps {
  personnelList: Personnel[];
  headquartersList: Headquarters[];
  redSitesList: RedSite[];
  onSelectKhuPho?: (kp: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  personnelList,
  headquartersList,
  redSitesList,
  onSelectKhuPho,
}) => {
  // Thống kê chức danh (phân biệt Nhân sự Ban CTMT với Danh bạ liên hệ mở rộng, không dùng ID)
  const stats = useMemo(() => {
    // 1. Tập nhân sự Ban Công tác Mặt trận 18 Khu phố (dựa theo chức danh & khu phố, loại bỏ Thường trực, Chuyên viên và liên hệ mở rộng)
    const targetList = personnelList.filter(isBanCTMTKhuPho);
    const targetTotal = targetList.length;

    const btt = personnelList.filter(isBanThuongTruc).length;
    const chuyenVien = personnelList.filter(isChuyenVien).length;
    const truongBan = targetList.filter(isKeyLeader).length;
    const phoBan = targetList.filter(isDeputyLeader).length;
    const capUy = targetList.filter(isPartyOfficial).length;
    const thanhVien = targetList.filter(isThanhVien).length;

    // Nhóm danh bạ liên hệ mở rộng (Bí thư Chi bộ & Cảnh sát khu vực)
    const biThuChiBoCount = personnelList.filter(isBiThuChiBo).length;
    const canhSatKhuVucCount = personnelList.filter(isCanhSatKhuVuc).length;
    const extendedTotal = personnelList.filter(isExtendedContact).length;
    const matTranSystemTotal = btt + chuyenVien + targetTotal;
    const totalAllContacts = personnelList.length;

    // 2. Tính CƠ CẤU GIỚI TÍNH trên nhân sự Ban CTMT (tuyệt đối không gộp người thiếu giới tính vào Nữ)
    let namCount = 0;
    let nuCount = 0;
    let unknownGenderCount = 0;
    targetList.forEach(p => {
      const g = removeVietnameseTones(
        String((p as any).gioi_tinh || (p as any).gioiTinh || p.gender || '')
      ).trim().toLowerCase();
      if (g === 'nam') {
        namCount++;
      } else if (g === 'nu') {
        nuCount++;
      } else {
        unknownGenderCount++;
      }
    });
    const genderKnownTotal = namCount + nuCount;

    // 3. Tính CƠ CẤU ĐỘ TUỔI trên nhân sự Ban CTMT có năm sinh hợp lệ
    const currentYear = 2026;
    let under40 = 0, age40_50 = 0, age51_60 = 0, over60 = 0;
    
    targetList.forEach(p => {
      const raw = (p as any).nam_sinh || (p as any).namSinh || p.namSinhNam || p.namSinhNu;
      const birthYear = raw ? parseInt(String(raw).replace(/\D/g, ''), 10) : null;
      if (birthYear && birthYear >= 1930 && birthYear <= currentYear) {
        const age = currentYear - birthYear;
        if (age < 40) under40++;
        else if (age <= 50) age40_50++;
        else if (age <= 60) age51_60++;
        else over60++;
      }
    });
    const ageKnownTotal = under40 + age40_50 + age51_60 + over60;

    // Thống kê đoàn thể kiêm nhiệm trên nhân sự Ban CTMT
    let phuNuCount = 0;
    let ccbCount = 0;
    let doanTnCount = 0;
    let nctCount = 0;
    let ctdCount = 0;

    targetList.forEach((p) => {
      const r = (p.chucDanhKhac || '').toLowerCase();
      if (r.includes('phụ nữ')) phuNuCount++;
      if (r.includes('cựu chiến binh')) ccbCount++;
      if (r.includes('đoàn') || r.includes('thanh niên')) doanTnCount++;
      if (r.includes('người cao tuổi')) nctCount++;
      if (r.includes('chữ thập đỏ')) ctdCount++;
    });

    return {
      total: targetTotal,
      btt,
      chuyenVien,
      truongBan,
      phoBan,
      thanhVien,
      capUy,
      biThuChiBoCount,
      canhSatKhuVucCount,
      extendedTotal,
      matTranSystemTotal,
      totalAllContacts,
      namCount,
      nuCount,
      unknownGenderCount,
      genderKnownTotal,
      ageKnownTotal,
      ageGroups: { under40, age40_50, age51_60, over60 },
      doanThe: { phuNuCount, ccbCount, doanTnCount, nctCount, ctdCount },
    };
  }, [personnelList]);

  return (
    <div className="space-y-6 pb-12">
      {/* Banner Tiêu đề Tổng quan */}
      <div className="bg-gradient-to-r from-red-950 via-red-900 to-amber-900 text-white p-5 sm:p-6 rounded-2xl shadow-md border border-amber-500/30">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2 border border-amber-400/40">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>BÁO CÁO SỐ LIỆU TỔNG HỢP</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-sans uppercase tracking-tight text-amber-200">
              BẢNG ĐIỀU HÀNH & THỐNG KÊ NHÂN SỰ MẶT TRẬN
            </h2>
            <p className="text-xs sm:text-sm text-red-100/90 mt-1 max-w-2xl">
              Tổng hợp cơ cấu nhân sự Ban Thường trực UB.MTTQ Việt Nam Phường và Ban Công tác Mặt trận 18 Khu phố phục vụ công tác lãnh đạo, chỉ đạo và báo cáo định kỳ.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-red-950/60 p-3 rounded-xl border border-amber-400/20 shrink-0">
            <div className="text-center px-3 border-r border-red-800">
              <span className="text-2xl font-black text-amber-300">{stats.total}</span>
              <p className="text-[10px] text-red-200 uppercase font-bold">Cán bộ</p>
            </div>
            <div className="text-center px-3 border-r border-red-800">
              <span className="text-2xl font-black text-white">18</span>
              <p className="text-[10px] text-red-200 uppercase font-bold">Khu phố</p>
            </div>
            <div className="text-center px-2">
              <span className="text-2xl font-black text-emerald-400">23</span>
              <p className="text-[10px] text-red-200 uppercase font-bold">Trụ sở</p>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Thẻ chỉ số chính (KPI Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Thường trực Phường</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
              <Star className="w-4 h-4 fill-amber-500 text-amber-600" />
            </div>
          </div>
          <p className="text-2xl font-black text-amber-900 mt-2">{stats.btt} cán bộ</p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">Chủ tịch & 4 Phó Chủ tịch UB.MTTQ VN phường</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Trưởng ban 18 KP</span>
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-800 flex items-center justify-center">
              <Award className="w-4 h-4 text-red-700" />
            </div>
          </div>
          <p className="text-2xl font-black text-red-900 mt-2">{stats.truongBan} / 18 cán bộ</p>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div 
              className="bg-red-700 h-full rounded-full" 
              style={{ width: `${Math.min((stats.truongBan / 18) * 100, 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Phó Trưởng ban 18 KP</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-700 flex items-center justify-center">
              <UserCheck className="w-4 h-4 text-red-700" />
            </div>
          </div>
          <p className="text-2xl font-black text-red-900 mt-2">{stats.phoBan} cán bộ</p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">18 Phó Trưởng ban cơ sở</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Cấp ủy Chi bộ</span>
            <div className="w-8 h-8 rounded-lg bg-red-100 text-red-800 flex items-center justify-center">
              <Shield className="w-4 h-4 text-red-700" />
            </div>
          </div>
          <p className="text-2xl font-black text-red-900 mt-2">{stats.capUy} cán bộ</p>
          <p className="text-[11px] text-slate-500 mt-0.5 font-medium">Tỷ lệ: {Math.round((stats.capUy / (stats.total || 1)) * 100)}% trên tổng số cán bộ thực tế</p>
        </div>
      </div>

      {/* Cơ cấu Giới tính & Độ tuổi */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Khối Giới tính */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-red-700" />
              <h3 className="text-sm font-bold text-slate-900 uppercase">Cơ cấu Giới tính (Ban CTMT)</h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">Có dữ liệu: {stats.genderKnownTotal}/{stats.total}</span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-200/80">
              <div className="text-xs font-bold text-blue-900 uppercase text-center">Nam giới</div>
              <div className="text-2xl font-black text-blue-950 mt-1 text-center">{stats.namCount}</div>
              <div className="text-[11px] text-blue-700 font-semibold mt-0.5 text-center">
                {stats.genderKnownTotal > 0 ? Math.round((stats.namCount / stats.genderKnownTotal) * 100) : 0}%
              </div>
            </div>

            <div className="bg-rose-50/70 p-3.5 rounded-xl border border-rose-200/80">
              <div className="text-xs font-bold text-rose-900 uppercase text-center">Nữ giới</div>
              <div className="text-2xl font-black text-rose-950 mt-1 text-center">{stats.nuCount}</div>
              <div className="text-[11px] text-rose-700 font-semibold mt-0.5 text-center">
                {stats.genderKnownTotal > 0 ? Math.round((stats.nuCount / stats.genderKnownTotal) * 100) : 0}%
              </div>
            </div>
          </div>

          {stats.unknownGenderCount > 0 && (
            <p className="text-[11px] text-slate-500 font-medium pt-1">
              Chưa có thông tin giới tính: <span className="font-bold text-slate-700">{stats.unknownGenderCount}</span> nhân sự (không tính vào Nam/Nữ)
            </p>
          )}
        </div>

        {/* Khối Độ tuổi */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-bold text-slate-900 uppercase">Cơ cấu Độ tuổi (Ban CTMT)</h3>
            </div>
            <span className="text-xs text-slate-500 font-medium">Có năm sinh: {stats.ageKnownTotal}/{stats.total}</span>
          </div>

          <div className="space-y-2.5 pt-1">
            {[
              { label: 'Dưới 40 tuổi', count: stats.ageGroups.under40, color: 'bg-emerald-500' },
              { label: 'Từ 40 - 50 tuổi', count: stats.ageGroups.age40_50, color: 'bg-blue-500' },
              { label: 'Từ 51 - 60 tuổi', count: stats.ageGroups.age51_60, color: 'bg-amber-500' },
              { label: 'Trên 60 tuổi', count: stats.ageGroups.over60, color: 'bg-red-500' },
            ].map((group) => (
              <div key={group.label} className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-slate-600">{group.label}</span>
                  <span className="text-slate-900">
                    {group.count} Đ/c ({stats.ageKnownTotal > 0 ? Math.round((group.count / stats.ageKnownTotal) * 100) : 0}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className={`${group.color} h-full rounded-full`} 
                    style={{ width: `${stats.ageKnownTotal > 0 ? (group.count / stats.ageKnownTotal) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Khối Đoàn thể kiêm nhiệm */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-amber-700" />
            <h3 className="text-sm font-bold text-slate-900 uppercase">Kiêm nhiệm Đoàn thể Cơ sở</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Phối hợp liên tịch</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-bold text-slate-600 uppercase">Phụ nữ</span>
            <span className="font-black text-red-900">{stats.doanThe.phuNuCount}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-bold text-slate-600 uppercase">Cựu chiến binh</span>
            <span className="font-black text-red-900">{stats.doanThe.ccbCount}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-bold text-slate-600 uppercase">Đoàn Thanh niên</span>
            <span className="font-black text-red-900">{stats.doanThe.doanTnCount}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-bold text-slate-600 uppercase">NCT & CTĐ</span>
            <span className="font-black text-red-900">{stats.doanThe.nctCount + stats.doanThe.ctdCount}</span>
          </div>
        </div>
      </div>

      {/* Khối Danh bạ liên hệ mở rộng (Tách biệt khỏi số liệu nhân sự Ban CTMT) */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-bold text-slate-900 uppercase">Phân tách Nhân sự Mặt trận & Danh bạ Liên hệ Mở rộng</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Tổng toàn danh bạ: {stats.totalAllContacts}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <div className="flex items-center justify-between p-3 rounded-lg bg-red-50/70 border border-red-100">
            <span className="text-[11px] font-bold text-red-900 uppercase">Hệ thống Mặt trận</span>
            <span className="font-black text-red-950">{stats.matTranSystemTotal}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50/70 border border-amber-100">
            <span className="text-[11px] font-bold text-amber-900 uppercase">Liên hệ mở rộng</span>
            <span className="font-black text-amber-950">{stats.extendedTotal}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-rose-50/70 border border-rose-100">
            <span className="text-[11px] font-bold text-rose-900 uppercase">Bí thư Chi bộ</span>
            <span className="font-black text-rose-950">{stats.biThuChiBoCount}</span>
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-50/70 border border-emerald-100">
            <span className="text-[11px] font-bold text-emerald-900 uppercase">Cảnh sát khu vực</span>
            <span className="font-black text-emerald-950">{stats.canhSatKhuVucCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
