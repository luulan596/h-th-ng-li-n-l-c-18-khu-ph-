/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - GIAO DIỆN CHÍNH & ĐIỀU PHỐI LEAFLET (MAP SECTION)
 * ==============================================================================
 * Tách riêng hoàn toàn từ src/components/AdminMap.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% số lượng điểm, 40 cơ sở Tôn giáo & Tín ngưỡng (22 Tín ngưỡng,
 * 18 Tôn giáo), kết nối bảng Supabase `ton_giao_tin_nguong`, marker icons,
 * popup chi tiết (Chỉ đường + Xem phố 360°) và danh sách 18 Cơ sở Tôn giáo.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Headquarters, RedSite, ReligiousBeliefSite } from '../../types';
import { ALL_RELIGIOUS_BELIEF_SITES } from '../../data/religiousBeliefSitesData';
import { fetchAllReligiousBeliefSites } from '../../services/religiousSiteService';
import {
  BELIEF_SUBTYPE_ORDER,
  BINH_TIEN_CENTER,
  BINH_TIEN_DEFAULT_ZOOM,
  MapPoint,
  OSM_TILE_ATTRIBUTION,
  OSM_TILE_URL,
  RELIGIOUS_SUBTYPE_ORDER,
  patchLeafletDomUtil,
} from './mapConstants';
import {
  createCustomMapIcon,
  hasValidCoordinates,
  isGovernmentHq,
  redSiteToMapPoint,
  religiousSiteToMapPoint,
} from './mapHelpers';
import { MapFilterHeader } from './MapFilterHeader';
import { MapDetailPopup } from './MapDetailPopup';
import { ReligiousDirectoryList } from './ReligiousDirectoryList';

patchLeafletDomUtil();

export interface MapSectionProps {
  headquartersList: Headquarters[];
  redSitesList: RedSite[];
  selectedKhuPhoFilter: string | null;
  onUpdateHeadquarters?: (updated: Headquarters[]) => void;
  webAppUrl?: string;
}

export const MapSection: React.FC<MapSectionProps> = ({
  headquartersList,
  redSitesList,
  selectedKhuPhoFilter,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: string]: L.Marker }>({});

  const [selectedHq, setSelectedHq] = useState<MapPoint | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubType, setSelectedSubType] = useState<string>('ALL');
  const [religiousBeliefSites, setReligiousBeliefSites] = useState<ReligiousBeliefSite[]>(
    ALL_RELIGIOUS_BELIEF_SITES
  );

  // Đồng bộ trực tiếp 40 cơ sở Tôn giáo & Tín ngưỡng từ bảng Supabase `ton_giao_tin_nguong`
  useEffect(() => {
    let mounted = true;
    fetchAllReligiousBeliefSites()
      .then((list) => {
        if (mounted && Array.isArray(list) && list.length > 0) {
          setReligiousBeliefSites(list);
        }
      })
      .catch((err) => console.warn('[MapSection] Lỗi đồng bộ ton_giao_tin_nguong:', err));
    return () => {
      mounted = false;
    };
  }, []);

  // Convert red sites to MapPoint structure
  const redSiteHqs: MapPoint[] = useMemo(
    () => redSitesList.map(redSiteToMapPoint),
    [redSitesList]
  );

  // Convert 18 Cơ sở Tôn giáo & 22 Cơ sở Tín ngưỡng (giữ nguyên 100% số lượng & phân loại)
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
  const govList: MapPoint[] = useMemo(
    () => headquartersList.filter(isGovernmentHq).map((hq) => ({ ...hq, hasExactCoords: true })),
    [headquartersList]
  );

  const kpList: MapPoint[] = useMemo(
    () =>
      headquartersList
        .filter((hq) => hq.loaiTruSo === 'khu_pho')
        .map((hq) => ({ ...hq, hasExactCoords: true })),
    [headquartersList]
  );

  const mappedReligiousCount = useMemo(
    () => religiousPoints.filter((p) => p.hasExactCoords).length,
    [religiousPoints]
  );

  const totalMappedCount =
    govList.length +
    kpList.length +
    redSitesList.length +
    beliefPoints.length +
    mappedReligiousCount;

  const religiousSubTypes = useMemo(
    () =>
      RELIGIOUS_SUBTYPE_ORDER.map((type) => ({
        type,
        count: religiousPoints.filter((p) => p.loaiCoSo === type).length,
      })),
    [religiousPoints]
  );

  const beliefSubTypes = useMemo(
    () =>
      BELIEF_SUBTYPE_ORDER.map((type) => ({
        type,
        count: beliefPoints.filter((p) => p.loaiCoSo === type).length,
      })),
    [beliefPoints]
  );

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
    if (selectedCategory === 'ALL') {
      return [...govList, ...kpList, ...redSiteHqs, ...beliefPoints, ...religiousPoints];
    }
    if (selectedCategory === 'GOVERNMENT') return govList;
    if (selectedCategory === 'KHU_PHO') return kpList;
    if (selectedCategory === 'RED_SITES') return redSiteHqs;
    if (selectedCategory === 'RELIGIOUS') return activeReligiousList;
    if (selectedCategory === 'BELIEF') return activeBeliefList;
    return headquartersList.filter((hq) => hq.loaiTruSo === selectedCategory);
  }, [
    selectedCategory,
    govList,
    kpList,
    redSiteHqs,
    beliefPoints,
    religiousPoints,
    activeReligiousList,
    activeBeliefList,
    headquartersList,
  ]);

  // 1. Initialize Leaflet Map instance once
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: BINH_TIEN_CENTER,
        zoom: BINH_TIEN_DEFAULT_ZOOM,
        zoomControl: true,
      });

      L.tileLayer(OSM_TILE_URL, {
        attribution: OSM_TILE_ATTRIBUTION,
        maxZoom: 19,
        subdomains: ['a', 'b', 'c'],
      }).addTo(map);

      mapInstanceRef.current = map;

      const timer = setTimeout(() => {
        try {
          map.invalidateSize();
        } catch {
          // ignore
        }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, []);

  // 2. Render Markers for filtered locations
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    try {
      map.stop();
    } catch {
      // ignore
    }

    Object.values(markersRef.current).forEach((marker: L.Marker) => {
      try {
        marker.off();
        marker.remove();
      } catch {
        // ignore
      }
    });
    markersRef.current = {};

    const bounds = L.latLngBounds([]);

    filteredList.forEach((hq) => {
      if (!hasValidCoordinates(hq)) return;
      const isSelected = selectedHq?.id === hq.id;
      const icon = createCustomMapIcon(hq, isSelected);

      const marker = L.marker([hq.toaDo.lat, hq.toaDo.lng], {
        icon,
        zIndexOffset: isSelected ? 1000 : 0,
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
      } catch {
        // ignore
      }
    }

    try {
      map.invalidateSize();
    } catch {
      // ignore
    }
  }, [filteredList]);

  // 3. Highlight selected marker in-place & fly to location
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    filteredList.forEach((hq) => {
      const marker = markersRef.current[hq.id];
      if (marker) {
        const isSelected = selectedHq?.id === hq.id;
        try {
          marker.setIcon(createCustomMapIcon(hq, isSelected));
          marker.setZIndexOffset(isSelected ? 1000 : 0);
        } catch {
          // ignore
        }
      }
    });

    if (hasValidCoordinates(selectedHq)) {
      try {
        map.flyTo([selectedHq!.toaDo.lat, selectedHq!.toaDo.lng], 17, { duration: 0.8 });
      } catch {
        // ignore
      }
    }
  }, [selectedHq?.id]);

  // 4. Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.stop();
          mapInstanceRef.current.remove();
        } catch {
          // ignore
        }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // 5. Sync with external Khu phố filter
  useEffect(() => {
    if (!mapInstanceRef.current || !selectedKhuPhoFilter || selectedKhuPhoFilter === 'ALL') return;

    const hq = headquartersList.find(
      (h) =>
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
        } catch {
          // ignore
        }
      }
    });
    observer.observe(mapContainerRef.current);
    return () => observer.disconnect();
  }, []);

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    setSelectedSubType('ALL');
    setSelectedHq(null);
  };

  const handleSelectSubType = (subType: string) => {
    setSelectedSubType(subType);
    setSelectedHq(null);
  };

  const handleDropdownSelect = (
    list: MapPoint[],
    value: string,
    shouldFitBoundsOnAll: boolean
  ) => {
    if (value === 'all') {
      setSelectedHq(null);
      if (shouldFitBoundsOnAll) {
        const validPts = list.filter(hasValidCoordinates);
        if (validPts.length > 0) {
          const bounds = L.latLngBounds(validPts.map((h) => [h.toaDo.lat, h.toaDo.lng]));
          if (bounds.isValid()) {
            try {
              mapInstanceRef.current?.fitBounds(bounds, { padding: [40, 40] });
            } catch {
              // ignore
            }
          }
        }
      }
    } else {
      const hq = list.find((h) => h.id === value);
      if (hq) {
        setSelectedHq(hq);
        if (hasValidCoordinates(hq)) {
          mapInstanceRef.current?.flyTo([hq.toaDo.lat, hq.toaDo.lng], 17, { duration: 1.0 });
        }
      }
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden my-3">
      {/* Header + 6 Category Filters + Sub-type Chips & Dropdowns */}
      <MapFilterHeader
        selectedCategory={selectedCategory}
        selectedSubType={selectedSubType}
        selectedHqId={selectedHq?.id}
        totalMappedCount={totalMappedCount}
        govList={govList}
        kpList={kpList}
        redSiteHqs={redSiteHqs}
        beliefPoints={beliefPoints}
        religiousPoints={religiousPoints}
        activeBeliefList={activeBeliefList}
        activeReligiousList={activeReligiousList}
        beliefSubTypes={beliefSubTypes}
        religiousSubTypes={religiousSubTypes}
        mappedReligiousCount={mappedReligiousCount}
        onSelectCategory={handleSelectCategory}
        onSelectSubType={handleSelectSubType}
        onDropdownSelect={handleDropdownSelect}
      />

      {/* Main Map Container */}
      <div className="relative w-full h-[480px] sm:h-[580px]">
        <div ref={mapContainerRef} className="w-full h-full z-10" />

        {/* Floating Detail Card */}
        <MapDetailPopup selectedHq={selectedHq} onClose={() => setSelectedHq(null)} />
      </div>

      {/* Directory List for Cơ sở Tôn giáo (giữ nguyên toàn bộ 18 cơ sở bên dưới) */}
      {selectedCategory === 'RELIGIOUS' && (
        <ReligiousDirectoryList
          religiousList={activeReligiousList}
          selectedHqId={selectedHq?.id}
          onSelectSite={setSelectedHq}
        />
      )}
    </div>
  );
};
