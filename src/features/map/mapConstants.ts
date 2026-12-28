/**
 * ==============================================================================
 * MODULE BẢN ĐỒ - KIỂU DỮ LIỆU, HẰNG SỐ PHÂN LOẠI & SAFE PATCH LEAFLET
 * ==============================================================================
 * Giữ nguyên 100% tâm bản đồ Phường Bình Tiên, thứ tự phân loại 7 loại Tôn giáo
 * (tách riêng Tịnh thất) & 2 loại Tín ngưỡng, và bản vá an toàn Leaflet DomUtil.
 */

import L from 'leaflet';
import { Headquarters } from '../../types';

export interface MapPoint extends Headquarters {
  nhomLon?: string;
  loaiCoSo?: string;
  qrUrl?: string | null;
  lienHeText?: string;
  hasExactCoords?: boolean;
}

export const BINH_TIEN_CENTER: [number, number] = [10.7485, 106.6521];
export const BINH_TIEN_DEFAULT_ZOOM = 16;

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const GOVERNMENT_CODES = ['CA', 'MTTQ', 'QS', 'TYT', 'UBND'] as const;

export const RELIGIOUS_SUBTYPE_ORDER = [
  'Chùa',
  'Niệm phật đường',
  'Tịnh xá',
  'Tịnh thất',
  'Công giáo',
  'Tin Lành',
  'Hồi giáo',
] as const;

export const BELIEF_SUBTYPE_ORDER = ['Miếu', 'Đình, Đền thờ'] as const;

let isLeafletDomUtilPatched = false;

/**
 * Safe monkey-patch for Leaflet DomUtil to prevent
 * "Cannot read properties of undefined (reading '_leaflet_pos')"
 */
export function patchLeafletDomUtil(): void {
  if (isLeafletDomUtilPatched) return;
  if (typeof window === 'undefined' || !L || !L.DomUtil) return;

  isLeafletDomUtilPatched = true;

  const originalGetPosition = L.DomUtil.getPosition;
  L.DomUtil.getPosition = function (el: any) {
    if (!el || typeof el !== 'object') {
      return new L.Point(0, 0);
    }
    try {
      return originalGetPosition ? originalGetPosition(el) : el._leaflet_pos || new L.Point(0, 0);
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
