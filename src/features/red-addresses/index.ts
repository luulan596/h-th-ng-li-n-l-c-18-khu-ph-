/**
 * ==============================================================================
 * CỔNG EXPORT TRUNG TÂM - MODULE ĐỊA CHỈ ĐỎ (RED ADDRESSES)
 * ==============================================================================
 */

export { RedAddressesSection } from './RedAddressesSection';
export type { RedAddressesSectionProps } from './RedAddressesSection';
export { RedAddressCard } from './RedAddressCard';
export type { RedAddressCardProps } from './RedAddressCard';
export { RedAddressDetailModal } from './RedAddressDetailModal';
export type { RedAddressDetailModalProps } from './RedAddressDetailModal';
export { AddRedAddressModal } from './AddRedAddressModal';
export type { AddRedAddressModalProps } from './AddRedAddressModal';
export {
  DEFAULT_NEW_RED_SITE_FORM,
  RED_ADDRESS_CATEGORIES,
  RED_ASSET_VERSION,
  RED_ASSET_VERSION_KEY,
  RED_SITES_CACHE_KEY,
  getHistoricalExcerptProfile,
} from './redAddressData';
export type { HistoricalExcerptProfile, NewRedSiteFormData } from './redAddressData';
export {
  buildRedSiteFromForm,
  formatImageUrl,
  getFallbackImageCandidates,
  getSiteGalleryImages,
  handleImageError,
} from './redAddressHelpers';
