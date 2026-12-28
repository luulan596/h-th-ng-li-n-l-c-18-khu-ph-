/**
 * ==============================================================================
 * CỔNG EXPORT TRUNG TÂM - MODULE TIỆN ÍCH (UTILITIES)
 * ==============================================================================
 */

export { UtilitiesSection } from './UtilitiesSection';
export type { UtilitiesSectionProps } from './UtilitiesSection';
export { UtilitiesMenuGrid, UtilitiesBreadcrumb } from './UtilitiesMenuGrid';
export type { UtilitiesMenuGridProps, UtilitiesBreadcrumbProps } from './UtilitiesMenuGrid';
export { DocumentLibraryPanel } from './DocumentLibraryPanel';
export type { DocumentLibraryPanelProps } from './DocumentLibraryPanel';
export { DocumentFormModal } from './DocumentFormModal';
export type { DocumentFormModalProps } from './DocumentFormModal';
export {
  MoveDocumentModal,
  CreateCategoryModal,
  RenameCategoryModal,
  hasDuplicateCategoryName,
} from './DocumentCategoryModals';
export type {
  MoveDocumentModalProps,
  CreateCategoryModalProps,
  RenameCategoryModalProps,
} from './DocumentCategoryModals';
export { UtilitiesLockControlModal, LockedNoticeModal } from './UtilitiesAdminModals';
export type {
  UtilitiesLockControlModalProps,
  LockedNoticeModalProps,
} from './UtilitiesAdminModals';
export {
  BASE_DOC_CATEGORY_OPTIONS,
  BINH_DAN_HOC_VU_SO_URL,
  SESSION_ACTIVE_UTILITY_KEY,
  STORAGE_KEY_LOCK,
  createDefaultDocForm,
  extractDocYear,
  formatDocDate,
  getDocTimestamp,
  getInitialLockConfig,
  saveLockConfig,
  toHtmlDateValue,
} from './utilitiesConfig';
export type {
  DocumentFormState,
  LockedNoticeInfo,
  UtilitiesLockConfig,
  UtilityTabKey,
} from './utilitiesConfig';
