/**
 * ==============================================================================
 * MODULE ĐỊA CHỈ ĐỎ - LOGIC XỬ LÝ ẢNH FALLBACK & TẠO BẢN GHI
 * ==============================================================================
 * Xóa bỏ hoàn toàn phụ thuộc chéo giữa RedAddressDetailModal và RedAddressesView.
 */

import React from 'react';
import { RedSite } from '../../types';
import { NewRedSiteFormData } from './redAddressData';

/**
 * Danh sách ảnh dự phòng cục bộ cho 3 di tích lịch sử Phường Bình Tiên
 */
export const getFallbackImageCandidates = (siteOrUrl?: string): string[] => {
  const query = (siteOrUrl || '').toLowerCase();
  if (query.includes('pham-van-chi') || query.includes('phạm văn chí') || query.includes('bình hòa')) {
    return ['/pham-van-chi.png', '/pham-van-chi%20(1).png', '/pham-van-chi.jpg'];
  }
  if (query.includes('nguoi-hoa') || query.includes('người hoa') || query.includes('lưu vinh')) {
    return [
      '/nha-truyen-thong-nguoi-hoa.png',
      '/nha-truyen-thong-nguoi-hoa%20(1).png',
      '/nha-truyen-thong-nguoi-hoa.jpg',
    ];
  }
  if (
    query.includes('hoa-van') ||
    query.includes('hoa vận') ||
    query.includes('gia phú') ||
    query.includes('hầm in')
  ) {
    return ['/ham-in-hoa-van.png', '/ham-in-hoa-van%20(1).png', '/ham-in-hoa-van.jpg'];
  }
  return ['/pham-van-chi.png', '/pham-van-chi%20(1).png', '/pham-van-chi.jpg'];
};

/**
 * Chuẩn hóa đường dẫn ảnh hiển thị
 */
export const formatImageUrl = (url?: string, siteIdentifier?: string): string => {
  if (
    !url ||
    url.includes('unsplash.com') ||
    url.includes('drive.google.com') ||
    url.includes('docs.google.com')
  ) {
    const candidates = getFallbackImageCandidates(siteIdentifier || url);
    return candidates[0] || '/pham-van-chi.png';
  }
  if (url.startsWith('/') && url.includes(' ')) {
    return url.replace(/ /g, '%20');
  }
  return url;
};

/**
 * Tự động chuyển sang ảnh dự phòng cục bộ nếu ảnh chính lỗi tải
 */
export const handleImageError = (
  e: React.SyntheticEvent<HTMLImageElement, Event>,
  siteIdentifier?: string
): void => {
  const imgElement = e.currentTarget;
  const currentSrc = imgElement.getAttribute('src') || '';
  const candidates = getFallbackImageCandidates(siteIdentifier || currentSrc);

  let nextIdx = parseInt(imgElement.dataset.fallbackIndex || '-1', 10);
  if (nextIdx === -1) {
    const found = candidates.findIndex(
      (c) => currentSrc.includes(encodeURI(c)) || currentSrc.includes(c)
    );
    nextIdx = found >= 0 ? found + 1 : 0;
  } else {
    nextIdx += 1;
  }

  if (nextIdx < candidates.length) {
    imgElement.dataset.fallbackIndex = String(nextIdx);
    imgElement.src = candidates[nextIdx];
  } else {
    imgElement.onerror = null;
  }
};

/**
 * Trích xuất danh sách ảnh gallery của 1 địa chỉ đỏ
 */
export function getSiteGalleryImages(site: RedSite): string[] {
  if (site.images && site.images.length > 0) {
    return site.images;
  }
  if (site.galleryImages && site.galleryImages.length > 0) {
    return site.galleryImages;
  }
  const fallback = site.image || site.imageUrl;
  return fallback ? [fallback] : ['/pham-van-chi.png'];
}

/**
 * Tạo đối tượng RedSite mới từ dữ liệu form (giữ nguyên toàn bộ keys)
 */
export function buildRedSiteFromForm(form: NewRedSiteFormData): RedSite | null {
  if (!form.name.trim()) return null;

  return {
    id: 'red_site_' + Date.now(),
    name: form.name.trim(),
    category: form.category.trim() || 'Di tích Lịch sử',
    address: form.address.trim() || 'Phường Bình Tiên, TP.HCM',
    summary: form.summary.trim() || 'Địa chỉ đỏ lưu giữ truyền thống lịch sử văn hóa.',
    detailedHistory: form.history.trim() || form.summary.trim(),
    imageUrl: form.imageUrl.trim() || '/pham-van-chi%20(1).png',
    galleryImages: form.imageUrl.trim() ? [form.imageUrl.trim()] : ['/pham-van-chi%20(1).png'],
    toaDo: {
      lat: parseFloat(form.lat) || 10.74825,
      lng: parseFloat(form.lng) || 106.6391,
    },
    openHours: '08:00 - 17:00',
    ticketPrice: 'Miễn phí',
    isFeatured: false,
  };
}
