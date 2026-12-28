import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Headquarters, RedSite, ReligiousBeliefSite } from '../types';
import { Navigation, MapPin, Phone, User, Landmark, ChevronDown, ExternalLink, Info, Eye } from 'lucide-react';
import { formatPhoneNumber, getGoogleMapsDirLink } from '../utils/helpers';
import { ALL_RELIGIOUS_BELIEF_SITES } from '../data/religiousBeliefSitesData';
import { fetchAllReligiousBeliefSites } from '../services/religiousSiteService';

// Safe monkey-patch for Leaflet DomUtil to prevent "Cannot read properties of undefined (reading '_leaflet_pos')"
if (typeof window !== 'undefined' && L && L.DomUtil) {
  const originalGetPosition = L.DomUtil.getPosition;
  L.DomUtil.getPosition = function (el: any) {
    if (!el || typeof el !== 'object') {
      return new L.Point(0, 0);
    }
    try {
      return originalGetPosition ? originalGetPosition(el) : (el._leaflet_pos || new L.Point(0, 0));
    } catch {
      return new L.Point(0, 0);
    }
  };

  const originalSetPosition = L.DomUtil.setPosition;
  L.DomUtil.setPosition = function (el: any, point: any) {
    if (!el || typeof el !== 'object') {
      return;
    }
    try {
      if (originalSetPosition) {
        originalSetPosition(el, point);
      } else {
        el._leaflet_pos = point;
      }
    } catch {
      // ignore detached node errors
    }
  };
}

interface MapPoint extends Headquarters {
  nhomLon?: string;
  loaiCoSo?: string;
  qrUrl?: string | null;
  lienHeText?: string;
  hasExactCoords?: boolean;
}

function extractPhonesFromText(...texts: (string | undefined)[]): string[] {
  const found = new Set<string>();
  for (const t of texts) {
    if (!t) continue;
    const matches = t.match(/0\d{8,10}/g);
    if (matches) {
      matches.forEach((m) => found.add(m));
    }
  }
  return Array.from(found);
}

function religiousSiteToMapPoint(site: ReligiousBeliefSite): MapPoint {
  const isReligion = site.nhom_lon === 'Cơ sở Tôn giáo';
  const phones = extractPhonesFromText(site.nguoi_chu_quan, site.lien_he);
  const hasCoords = typeof site.lat === 'number' && typeof site.lng === 'number';
  return {
    id: site.id,
    tenTruSo: site.name,
    loaiTruSo: (isReligion ? 'RELIGIOUS' : 'BELIEF') as any,
    nhomLon: site.nhom_lon,
    loaiCoSo: site.loai_co_so,
    khuPhoThuocVong: site.khu_pho,
    diaChi: site.address,
    canBoPhuTrach: site.nguoi_chu_quan || '',
    lienHeText: site.lien_he || '',
    soDienThoai: phones[0] || '',
    qrUrl: site.qr_url,
    hasExactCoords: hasCoords,
    toaDo: hasCoords
      ? { lat: site.lat as number, lng: site.lng as number }
      : { lat: NaN, lng: NaN },
  };
}

interface AdminMapProps {
  headquartersList: Headquarters[];
  redSitesList: RedSite[];
  selectedKhuPhoFilter: string | null;
  onUpdateHeadquarters?: (updated: Headquarters[]) => void;
  webAppUrl?: string;
}

export const AdminMap: React.FC<AdminMapProps> = ({ 
  headquartersList, 
  redSitesList,
  selectedKhuPhoFilter
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});

  const [selectedHq, setSelectedHq] = useState<MapPoint | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubType, setSelectedSubType] = useState<string>('ALL');
  const [religiousBeliefSites, setReligiousBeliefSites] = useState<ReligiousBeliefSite[]>(ALL_RELIGIOUS_BELIEF_SITES);

  // Đồng bộ trực tiếp 40 cơ sở Tôn giáo & Tín ngưỡng từ bảng Supabase `ton_giao_tin_nguong`
  useEffect(() => {
    let mounted = true;
    fetchAllReligiousBeliefSites()
      .then((list) => {
        if (mounted && Array.isArray(list) && list.length > 0) {
          setReligiousBeliefSites(list);
        }
      })
      .catch((err) => console.warn('[AdminMap] Lỗi đồng bộ ton_giao_tin_nguong:', err));
    return () => {
      mounted = false;
    };
  }, []);

  // Convert red sites to MapPoint structure
  const redSiteHqs: MapPoint[] = useMemo(() => {
    return redSitesList.map((site) => ({
      id: site.id,
      tenTruSo: `🚩 ${site.name}`,
      loaiTruSo: 'RED_SITE' as any,
      diaChi: site.address,
      soDienThoai: '',
      gioLamViec: site.openHours || 'Tất cả các ngày trong tuần',
      canBoPhuTrach: site.category || 'Ban Quản lý Di tích',
      chucVuCanBo: 'Phụ trách',
      toaDo: site.toaDo || { lat: 10.7485, lng: 106.6521 },
      moTaChucNang: site.summary,
      hasExactCoords: true,
    }));
  }, [redSitesList]);

  // Convert 18 Cơ sở Tôn giáo & 22 Cơ sở Tín ngưỡng (từ Supabase `ton_giao_tin_nguong`)
  const religiousPoints: MapPoint[] = useMemo(
    () =>
      religiousBeliefSites
        .filter((s) => s.nhom_lon === 'Cơ sở Tôn giáo')
        .sort((a, b) => a.stt - b.stt)
        .map(religiousSiteToMapPoint),
    [religiousBeliefSites]
  );
  const beliefPoints: MapPoint[] = useMemo(
    () =>
      religiousBeliefSites
        .filter((s) => s.nhom_lon === 'Cơ sở Tín ngưỡng')
        .sort((a, b) => a.stt - b.stt)
        .map(religiousSiteToMapPoint),
    [religiousBeliefSites]
  );

  // Filtered lists for counts and dropdowns
  const govList: MapPoint[] = useMemo(() => {
    return headquartersList
      .filter((hq) => 
        (hq.loaiTruSo as string) === 'CO_QUAN' || 
        ['CA', 'MTTQ', 'QS', 'TYT', 'UBND'].includes(String(hq.ma_tru_so || '').toUpperCase()) ||
        (!hq.khuPhoThuocVong && (hq.loaiTruSo as string) !== 'RED_SITE')
      )
      .map((hq) => ({ ...hq, hasExactCoords: true }));
  }, [headquartersList]);
  
  const govCount = govList.length;
  const kpList: MapPoint[] = useMemo(
    () => headquartersList.filter((hq) => hq.loaiTruSo === 'khu_pho').map((hq) => ({ ...hq, hasExactCoords: true })),
    [headquartersList]
  );
  const kpCount = kpList.length;
  const mappedReligiousCount = useMemo(() => religiousPoints.filter((p) => p.hasExactCoords).length, [religiousPoints]);
  const totalMappedCount = govCount + kpCount + redSitesList.length + beliefPoints.length + mappedReligiousCount;

  const religiousSubTypes = useMemo(() => {
    const order = ['Chùa', 'Niệm phật đường', 'Tịnh xá', 'Tịnh thất', 'Công giáo', 'Tin Lành', 'Hồi giáo'];
    return order.map((type) => ({
      type,
      count: religiousPoints.filter((p) => p.loaiCoSo === type).length,
    }));
  }, [religiousPoints]);

  const beliefSubTypes = useMemo(() => {
    const order = ['Miếu', 'Đình, Đền thờ'];
    return order.map((type) => ({
      type,
      count: beliefPoints.filter((p) => p.loaiCoSo === type).length,
    }));
  }, [beliefPoints]);

  const activeReligiousList = useMemo(() => {
    if (selectedSubType === 'ALL') return religiousPoints;
    return religiousPoints.filter((p) => p.loaiCoSo === selectedSubType);
  }, [religiousPoints, selectedSubType]);

  const activeBeliefList = useMemo(() => {
    if (selectedSubType === 'ALL') return beliefPoints;
    return beliefPoints.filter((p) => p.loaiCoSo === selectedSubType);
  }, [beliefPoints, selectedSubType]);

  // Filtered list for map rendering
  const filteredList: MapPoint[] = useMemo(() => {
    if (selectedCategory === 'ALL') return [...govList, ...kpList, ...redSiteHqs, ...beliefPoints, ...religiousPoints];
    if (selectedCategory === 'GOVERNMENT') return govList;
    if (selectedCategory === 'KHU_PHO') return kpList;
    if (selectedCategory === 'RED_SITES') return redSiteHqs;
    if (selectedCategory === 'RELIGIOUS') return activeReligiousList;
    if (selectedCategory === 'BELIEF') return activeBeliefList;
    return headquartersList.filter((hq) => hq.loaiTruSo === selectedCategory);
  }, [selectedCategory, govList, kpList, redSiteHqs, beliefPoints, religiousPoints, activeReligiousList, activeBeliefList, headquartersList]);

  // Original Custom Icons + Religious / Belief icons
  const createCustomIcon = (hq: MapPoint, isSelected: boolean) => {
    const isRedSite = (hq.loaiTruSo as string) === 'RED_SITE';
    const isReligious = (hq.loaiTruSo as string) === 'RELIGIOUS';
    const isBelief = (hq.loaiTruSo as string) === 'BELIEF';
    const isGov = !isRedSite && !isReligious && !isBelief && (
      (hq.loaiTruSo as string) === 'CO_QUAN' || 
      hq.loaiDiem === 'CO_QUAN' ||
      ['CA', 'MTTQ', 'QS', 'TYT', 'UBND'].includes(String(hq.ma_tru_so || '').toUpperCase()) ||
      !hq.khuPhoThuocVong
    );
    
    let bgColor = 'bg-red-600';
    let borderColor = 'border-amber-300';
    let iconHtml = '🏛️';

    if (isRedSite) {
      bgColor = 'bg-amber-600';
      borderColor = 'border-red-300';
      iconHtml = '<span class="text-base">🚩</span>';
    } else if (isReligious) {
      bgColor = 'bg-amber-700';
      borderColor = 'border-amber-200';
      const symbol = hq.loaiCoSo === 'Công giáo' || hq.loaiCoSo === 'Tin Lành'
        ? '✝️'
        : hq.loaiCoSo === 'Hồi giáo'
        ? '☪️'
        : '☸️';
      iconHtml = `<span class="text-sm">${symbol}</span>`;
    } else if (isBelief) {
      bgColor = hq.loaiCoSo === 'Đình, Đền thờ' ? 'bg-fuchsia-800' : 'bg-purple-700';
      borderColor = 'border-amber-300';
      iconHtml = `<span class="text-sm">${hq.loaiCoSo === 'Đình, Đền thờ' ? '🏮' : '⛩️'}</span>`;
    } else if (isGov) {
      bgColor = 'bg-blue-600';
      borderColor = 'border-amber-300';
      iconHtml = '<span class="text-base">🏛️</span>';
    } else {
      switch (hq.loaiTruSo) {
        case 'khu_pho': {
          bgColor = 'bg-red-700';
          borderColor = 'border-amber-400';
          const match = hq.tenTruSo.match(/\d+/) || hq.khuPhoThuocVong?.match(/\d+/);
          const kpNum = match ? match[0] : '';
          iconHtml = `
            <div class="flex flex-col items-center justify-center leading-none text-white select-none">
              <span class="text-[8px] font-black tracking-tighter text-amber-300 uppercase">KP</span>
              <span class="text-[11px] sm:text-xs font-black -mt-0.5">${kpNum}</span>
            </div>
          `;
          break;
        }
      }
    }

    const animClass = isSelected ? 'animate-selected-jump z-50 scale-125' : 'animate-pin-jump hover:scale-110';
    const ringClass = isSelected ? 'ring-3 sm:ring-4 ring-amber-400 shadow-xl' : 'shadow-md';

    const html = `
      <div class="relative group cursor-pointer ${animClass}">
        <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-full ${bgColor} border-2 ${borderColor} ${ringClass} flex items-center justify-center text-white overflow-hidden transition-transform">
          ${iconHtml}
        </div>
        <div class="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 sm:w-2 sm:h-2 ${bgColor} rotate-45 border-r border-b ${borderColor}"></div>
      </div>
    `;

    return L.divIcon({
      html,
      className: 'custom-leaflet-marker',
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -36],
    });
  };

  // 1. Initialize Map instance once
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [10.7485, 106.6521], // Center of Ward Binh Tien
        zoom: 16,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
        subdomains: ['a', 'b', 'c']
      }).addTo(map);

      mapInstanceRef.current = map;

      const timer = setTimeout(() => {
        try {
          map.invalidateSize();
        } catch { /* ignore */ }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, []);

  // 2. Render Markers for filtered locations (only when filteredList changes)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Stop active flyTo/zoom animation to prevent accessing removed nodes
    try {
      map.stop();
    } catch { /* ignore */ }

    // Clear existing markers safely
    Object.values(markersRef.current).forEach((marker: L.Marker) => {
      try {
        marker.off();
        marker.remove();
      } catch { /* ignore */ }
    });
    markersRef.current = {};

    const bounds = L.latLngBounds([]);

    filteredList.forEach((hq) => {
      if (!hq.toaDo || !Number.isFinite(hq.toaDo.lat) || !Number.isFinite(hq.toaDo.lng)) return;
      const isSelected = selectedHq?.id === hq.id;
      const icon = createCustomIcon(hq, isSelected);

      const marker = L.marker([hq.toaDo.lat, hq.toaDo.lng], { 
        icon,
        zIndexOffset: isSelected ? 1000 : 0
      }).addTo(map);

      marker.on('click', () => {
        setSelectedHq(hq);
      });

      bounds.extend([hq.toaDo.lat, hq.toaDo.lng]);
      markersRef.current[hq.id] = marker;
    });

    if (bounds.isValid() && filteredList.length > 0 && !selectedHq) {
      try {
        map.fitBounds(bounds, { padding: [35, 35], maxZoom: 17 });
      } catch { /* ignore */ }
    }

    try {
      map.invalidateSize();
    } catch { /* ignore */ }
  }, [filteredList]);

  // 3. Highlight selected marker in-place & fly to location without recreating markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Update icons for all markers smoothly
    filteredList.forEach((hq) => {
      const marker = markersRef.current[hq.id];
      if (marker) {
        const isSelected = selectedHq?.id === hq.id;
        try {
          marker.setIcon(createCustomIcon(hq, isSelected));
          marker.setZIndexOffset(isSelected ? 1000 : 0);
        } catch { /* ignore */ }
      }
    });

    if (selectedHq?.toaDo && Number.isFinite(selectedHq.toaDo.lat) && Number.isFinite(selectedHq.toaDo.lng)) {
      try {
        map.flyTo([selectedHq.toaDo.lat, selectedHq.toaDo.lng], 17, { duration: 0.8 });
      } catch { /* ignore */ }
    }
  }, [selectedHq?.id]);

  // 4. Handle unmount - absolute cleanup
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.stop();
          mapInstanceRef.current.remove();
        } catch { /* ignore */ }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 5. Sync with external Khu phố filter
  useEffect(() => {
    if (!mapInstanceRef.current || !selectedKhuPhoFilter || selectedKhuPhoFilter === 'ALL') return;
    
    const hq = headquartersList.find(h => 
      h.loaiTruSo === 'khu_pho' && 
      (h.khuPhoThuocVong === selectedKhuPhoFilter || h.tenTruSo.includes(selectedKhuPhoFilter))
    );
    
    if (hq) {
      setSelectedHq(hq);
    }
  }, [selectedKhuPhoFilter, headquartersList]);

  // 6. Responsive resize observer
  useEffect(() => {
    if (!mapContainerRef.current) return;
    const observer = new ResizeObserver(() => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.invalidateSize();
        } catch { /* ignore */ }
      }
    });
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden my-3">
      
      {/* Original Header */}
      <div className="bg-red-900 px-3 py-2.5 text-white flex flex-col gap-2 border-b-2 border-amber-500 overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-300">
              BẢN ĐỒ TRỤ SỞ, ĐỊA CHỈ ĐỎ & TÔN GIÁO - TÍN NGƯỠNG
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-1.5 w-full">
          <button
            onClick={() => {
              setSelectedCategory('ALL');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            Tất cả ({totalMappedCount})
          </button>
          <button
            onClick={() => {
              setSelectedCategory('GOVERNMENT');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'GOVERNMENT'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <span>🏛️</span>
            <span>Cơ quan ({govCount})</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${selectedCategory === 'GOVERNMENT' ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={() => {
              setSelectedCategory('KHU_PHO');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'KHU_PHO'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <span>📍</span>
            <span>Khu phố ({kpCount})</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${selectedCategory === 'KHU_PHO' ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={() => {
              setSelectedCategory('RED_SITES');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'RED_SITES'
                ? 'bg-amber-400 text-red-950 shadow-sm'
                : 'bg-red-950/80 hover:bg-red-800 text-red-100 border border-red-800/80'
            }`}
          >
            <Landmark className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>Địa chỉ đỏ ({redSitesList.length})</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${selectedCategory === 'RED_SITES' ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={() => {
              setSelectedCategory('BELIEF');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'BELIEF'
                ? 'bg-purple-300 text-purple-950 shadow-sm'
                : 'bg-purple-950/80 hover:bg-purple-900 text-purple-100 border border-purple-700/80'
            }`}
          >
            <span>⛩️</span>
            <span>Tín ngưỡng ({beliefPoints.length})</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${selectedCategory === 'BELIEF' ? 'rotate-180' : ''}`} />
          </button>
          <button
            onClick={() => {
              setSelectedCategory('RELIGIOUS');
              setSelectedSubType('ALL');
              setSelectedHq(null);
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
              selectedCategory === 'RELIGIOUS'
                ? 'bg-amber-300 text-amber-950 shadow-sm'
                : 'bg-amber-950/80 hover:bg-amber-900 text-amber-100 border border-amber-700/80'
            }`}
          >
            <span>☸️</span>
            <span>Tôn giáo ({religiousPoints.length})</span>
            <ChevronDown className={`w-3 h-3 transition-transform ${selectedCategory === 'RELIGIOUS' ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Dropdown Selectors */}
      {selectedCategory === 'GOVERNMENT' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedHq(null);
                  if (govList.length > 0) {
                    const bounds = L.latLngBounds(govList.map(h => [h.toaDo.lat, h.toaDo.lng]));
                    if (bounds.isValid()) {
                      try {
                        mapInstanceRef.current?.fitBounds(bounds, { padding: [40, 40] });
                      } catch { /* ignore */ }
                    }
                  }
                } else {
                  const hq = govList.find(h => h.id === val);
                  if (hq) {
                    setSelectedHq(hq);
                    mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.2 });
                  }
                }
              }}
              value={selectedHq?.id || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {govCount} Cơ quan Phường</option>
              {govList.map(hq => {
                const displayName = (hq.tenTruSo === 'Ủy ban nhân dân Phường' || hq.id === 'ubnd-phuong' || hq.ma_tru_so === 'UBND')
                  ? 'ĐẢNG ỦY - HĐND - UBND - UBMTTQVN PHƯỜNG'
                  : hq.tenTruSo;
                return (
                  <option key={hq.id} value={hq.id}>{displayName}</option>
                );
              })}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'KHU_PHO' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedHq(null);
                  if (kpList.length > 0) {
                    const bounds = L.latLngBounds(kpList.map(h => [h.toaDo.lat, h.toaDo.lng]));
                    if (bounds.isValid()) {
                      try {
                        mapInstanceRef.current?.fitBounds(bounds, { padding: [40, 40] });
                      } catch { /* ignore */ }
                    }
                  }
                } else {
                  const hq = kpList.find(h => h.id === val);
                  if (hq) {
                    setSelectedHq(hq);
                    mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.2 });
                  }
                }
              }}
              value={selectedHq?.id || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {kpCount} Khu phố</option>
              {kpList.map(hq => (
                <option key={hq.id} value={hq.id}>{hq.tenTruSo}</option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'RED_SITES' && (
        <div className="bg-red-800/95 px-3 py-2.5 border-b border-amber-500/30 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="relative">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedHq(null);
                  if (redSiteHqs.length > 0) {
                    const bounds = L.latLngBounds(redSiteHqs.map(h => [h.toaDo.lat, h.toaDo.lng]));
                    if (bounds.isValid()) {
                      try {
                        mapInstanceRef.current?.fitBounds(bounds, { padding: [40, 40] });
                      } catch { /* ignore */ }
                    }
                  }
                } else {
                  const hq = redSiteHqs.find(h => h.id === val);
                  if (hq) {
                    setSelectedHq(hq);
                    mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.2 });
                  }
                }
              }}
              value={selectedHq?.id || 'all'}
              className="w-full bg-red-950 border border-amber-500/30 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {redSiteHqs.length} Địa chỉ đỏ</option>
              {redSiteHqs.map(hq => (
                <option key={hq.id} value={hq.id}>{hq.tenTruSo.replace('🚩 ', '')}</option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'BELIEF' && (
        <div className="bg-purple-950/95 px-3 py-2.5 border-b border-purple-400/30 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                setSelectedSubType('ALL');
                setSelectedHq(null);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                selectedSubType === 'ALL'
                  ? 'bg-amber-400 text-purple-950'
                  : 'bg-purple-900/80 text-purple-100 hover:bg-purple-800 border border-purple-700'
              }`}
            >
              Tất cả ({beliefPoints.length})
            </button>
            {beliefSubTypes.map(({ type, count }) => (
              <button
                key={type}
                onClick={() => {
                  setSelectedSubType(type);
                  setSelectedHq(null);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  selectedSubType === type
                    ? 'bg-amber-400 text-purple-950'
                    : 'bg-purple-900/80 text-purple-100 hover:bg-purple-800 border border-purple-700'
                }`}
              >
                {type} ({count})
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedHq(null);
                  const validPts = activeBeliefList.filter((h) => Number.isFinite(h.toaDo.lat) && Number.isFinite(h.toaDo.lng));
                  if (validPts.length > 0) {
                    const bounds = L.latLngBounds(validPts.map((h) => [h.toaDo.lat, h.toaDo.lng]));
                    if (bounds.isValid()) {
                      try { mapInstanceRef.current?.fitBounds(bounds, { padding: [40, 40] }); } catch { /* ignore */ }
                    }
                  }
                } else {
                  const hq = activeBeliefList.find((h) => h.id === val);
                  if (hq) {
                    setSelectedHq(hq);
                    if (Number.isFinite(hq.toaDo.lat) && Number.isFinite(hq.toaDo.lng)) {
                      mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.0 });
                    }
                  }
                }
              }}
              value={selectedHq?.id || 'all'}
              className="w-full bg-purple-900 border border-purple-400/40 text-purple-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-400 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Tất cả {activeBeliefList.length} Cơ sở Tín ngưỡng</option>
              {activeBeliefList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  {hq.tenTruSo} — {hq.diaChi} ({hq.khuPhoThuocVong})
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {selectedCategory === 'RELIGIOUS' && (
        <div className="bg-amber-950/95 px-3 py-2.5 border-b border-amber-400/30 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => {
                setSelectedSubType('ALL');
                setSelectedHq(null);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                selectedSubType === 'ALL'
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-amber-900/80 text-amber-100 hover:bg-amber-800 border border-amber-700'
              }`}
            >
              Tất cả ({religiousPoints.length})
            </button>
            {religiousSubTypes.map(({ type, count }) => (
              <button
                key={type}
                onClick={() => {
                  setSelectedSubType(type);
                  setSelectedHq(null);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                  selectedSubType === type
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-amber-900/80 text-amber-100 hover:bg-amber-800 border border-amber-700'
                }`}
              >
                {type} ({count})
              </button>
            ))}
          </div>
          <div className="relative">
            <select
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'all') {
                  setSelectedHq(null);
                } else {
                  const hq = activeReligiousList.find((h) => h.id === val);
                  if (hq) {
                    setSelectedHq(hq);
                    if (Number.isFinite(hq.toaDo.lat) && Number.isFinite(hq.toaDo.lng)) {
                      mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.0 });
                    }
                  }
                }
              }}
              value={selectedHq?.id || 'all'}
              className="w-full bg-amber-900 border border-amber-400/40 text-amber-50 text-xs font-bold rounded-lg py-2.5 px-3 pr-10 focus:outline-none focus:ring-2 focus:ring-amber-400 appearance-none cursor-pointer shadow-sm"
            >
              <option value="all">Chọn nhanh trong {activeReligiousList.length} Cơ sở Tôn giáo...</option>
              {activeReligiousList.map((hq) => (
                <option key={hq.id} value={hq.id}>
                  [{hq.loaiCoSo}] {hq.tenTruSo} — {hq.diaChi} ({hq.khuPhoThuocVong})
                </option>
              ))}
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-amber-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
          {mappedReligiousCount < religiousPoints.length && (
            <div className="flex items-start gap-1.5 text-[11px] text-amber-200/95 bg-amber-900/60 border border-amber-600/40 rounded-lg px-2.5 py-1.5">
              <Info className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              <span>
                18 Cơ sở Tôn giáo đang chờ bổ sung link tọa độ QR (chưa cắm ghim tạm để tránh lệch hẻm). Bạn vẫn có thể chọn ở danh sách trên hoặc bảng bên dưới để xem Người chủ quản, gọi điện & chỉ đường theo địa chỉ.
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main Map Container */}
      <div className="relative w-full h-[480px] sm:h-[580px]">
        <div ref={mapContainerRef} className="w-full h-full z-10" />

        {/* Floating Detail Card */}
        {selectedHq && (
          <div className="absolute bottom-4 left-3 right-3 sm:left-4 sm:right-auto sm:max-w-[360px] z-20 bg-white rounded-xl p-2.5 sm:p-3.5 shadow-2xl border border-amber-300 animate-slide-up">
            
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="space-y-1 min-w-0">
                {selectedHq.nhomLon && selectedHq.loaiCoSo && (
                  <span className={`inline-block px-2 py-0.5 rounded font-bold text-[9.5px] tracking-wide ${
                    selectedHq.nhomLon === 'Cơ sở Tín ngưỡng'
                      ? 'bg-purple-100 text-purple-900 border border-purple-300'
                      : 'bg-amber-100 text-amber-950 border border-amber-300'
                  }`}>
                    {selectedHq.nhomLon} › {selectedHq.loaiCoSo}
                  </span>
                )}
                <div className="inline-block px-2 py-0.5 rounded font-bold uppercase text-[10px] bg-red-900 text-amber-300 tracking-wide shadow-xs max-w-full leading-snug">
                  {(selectedHq.tenTruSo === 'Ủy ban nhân dân Phường' || selectedHq.id === 'ubnd-phuong' || selectedHq.ma_tru_so === 'UBND')
                    ? 'ĐẢNG ỦY - HĐND - UBND - UBMTTQVN PHƯỜNG'
                    : selectedHq.tenTruSo}
                </div>
              </div>
              <button
                onClick={() => setSelectedHq(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold p-1 hover:bg-slate-100 rounded transition-colors cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700 pb-1.5 mb-1.5 border-b border-slate-100">
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-snug">{selectedHq.diaChi}</span>
              </div>
              {selectedHq.khuPhoThuocVong && (
                <div className="flex items-center gap-1.5 ml-5 text-slate-500 font-bold uppercase tracking-wider text-[9.5px]">
                  <span>{selectedHq.khuPhoThuocVong}</span>
                </div>
              )}
            </div>

            {(selectedHq.canBoPhuTrach || selectedHq.lienHeText || selectedHq.soDienThoai) && (
              <div className="flex flex-col gap-1.5 text-[11px] text-slate-600 pb-2 mb-2 border-b border-slate-100">
                {selectedHq.canBoPhuTrach && (
                  <div className="flex items-start gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                    <span className="leading-snug">
                      <strong className="text-slate-800">{selectedHq.canBoPhuTrach}</strong>
                      {selectedHq.chucVuCanBo ? ` (${selectedHq.chucVuCanBo})` : ''}
                    </span>
                  </div>
                )}
                {selectedHq.lienHeText && selectedHq.lienHeText !== selectedHq.soDienThoai && (
                  <div className="flex items-start gap-1.5 text-[10.5px] text-slate-600 ml-5">
                    <span>Liên hệ: <strong className="text-slate-800">{selectedHq.lienHeText}</strong></span>
                  </div>
                )}
                {extractPhonesFromText(selectedHq.soDienThoai, selectedHq.canBoPhuTrach, selectedHq.lienHeText).map((phone) => (
                  <div key={phone} className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="flex items-center gap-1.5 font-bold text-slate-700 font-mono">
                      <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                      {formatPhoneNumber(phone)}
                    </span>
                    <a
                      href={`tel:${phone}`}
                      className="px-2.5 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 shadow-xs transition-all active:scale-95"
                    >
                      <Phone className="w-2.5 h-2.5" />
                      <span>Gọi</span>
                    </a>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-0.5 space-y-1.5">
              <button
                onClick={() => {
                  const url = selectedHq.qrUrl
                    ? selectedHq.qrUrl
                    : Number.isFinite(selectedHq.toaDo?.lat) && Number.isFinite(selectedHq.toaDo?.lng)
                    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedHq.toaDo.lat},${selectedHq.toaDo.lng}`
                    : getGoogleMapsDirLink(selectedHq.diaChi || selectedHq.tenTruSo);
                  window.open(url, '_blank', 'noopener,noreferrer');
                }}
                className="w-full min-h-[36px] py-1.5 px-3 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md active:scale-98 transition-all cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5 fill-slate-950" />
                <span>{selectedHq.qrUrl ? 'CHỈ ĐƯỜNG (LINK GỐC)' : 'CHỈ ĐƯỜNG ĐẾN VỊ TRÍ'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              {selectedHq.nhomLon &&
                Number.isFinite(selectedHq.toaDo?.lat) &&
                Number.isFinite(selectedHq.toaDo?.lng) && (
                  <button
                    type="button"
                    onClick={() => {
                      const streetViewUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${selectedHq.toaDo!.lat},${selectedHq.toaDo!.lng}`;
                      window.open(streetViewUrl, '_blank', 'noopener,noreferrer');
                    }}
                    className="w-full min-h-[34px] py-1.5 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm active:scale-98 transition-all cursor-pointer"
                    title="Mở Google Street View 360° tại vị trí cơ sở"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>XEM PHỐ 360° (STREET VIEW)</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
            </div>
          </div>
        )}
      </div>

      {/* Directory List for Cơ sở Tôn giáo (18 cơ sở đang chờ tọa độ QR) */}
      {selectedCategory === 'RELIGIOUS' && (
        <div className="border-t border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-950">
              Danh sách Cơ sở Tôn giáo ({activeReligiousList.length})
            </h3>
            <span className="text-[10px] font-semibold text-slate-500">Chạm vào thẻ để mở chi tiết & gọi điện</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-1">
            {activeReligiousList.map((site) => {
              const phones = extractPhonesFromText(site.soDienThoai, site.canBoPhuTrach, site.lienHeText);
              const isSelected = selectedHq?.id === site.id;
              return (
                <div
                  key={site.id}
                  onClick={() => setSelectedHq(site)}
                  className={`p-2.5 rounded-xl border text-xs transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                    isSelected
                      ? 'bg-amber-50 border-amber-500 ring-1 ring-amber-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-amber-300 hover:bg-amber-50/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200">
                        {site.loaiCoSo}
                      </span>
                      <span className="text-[9.5px] font-bold text-slate-500">{site.khuPhoThuocVong}</span>
                    </div>
                    <p className="font-bold text-slate-900 leading-snug">{site.tenTruSo}</p>
                    <p className="text-[11px] text-slate-600 flex items-start gap-1">
                      <MapPin className="w-3 h-3 text-red-600 shrink-0 mt-0.5" />
                      <span>{site.diaChi}</span>
                    </p>
                    {site.canBoPhuTrach && (
                      <p className="text-[10.5px] text-slate-600 line-clamp-2">{site.canBoPhuTrach}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                    {phones[0] ? (
                      <a
                        href={`tel:${phones[0]}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1"
                      >
                        <Phone className="w-2.5 h-2.5" />
                        <span>{formatPhoneNumber(phones[0])}</span>
                      </a>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Chưa có SĐT</span>
                    )}
                    <div className="flex items-center gap-1.5">
                      {Number.isFinite(site.toaDo?.lat) && Number.isFinite(site.toaDo?.lng) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const streetViewUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${site.toaDo!.lat},${site.toaDo!.lng}`;
                            window.open(streetViewUrl, '_blank', 'noopener,noreferrer');
                          }}
                          className="px-2 py-1 bg-sky-100 hover:bg-sky-200 text-sky-900 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Mở Google Street View 360°"
                        >
                          <Eye className="w-2.5 h-2.5" />
                          <span>360°</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          window.open(getGoogleMapsDirLink(site.diaChi || site.tenTruSo), '_blank', 'noopener,noreferrer');
                        }}
                        className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Navigation className="w-2.5 h-2.5" />
                        <span>Chỉ đường</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
