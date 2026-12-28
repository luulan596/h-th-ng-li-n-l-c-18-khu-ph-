/**
 * ==============================================================================
 * CỔNG EXPORT TRUNG TÂM - MODULE HỘP THƯ GÓP Ý (FEEDBACK)
 * ==============================================================================
 */

export { FeedbackSection } from './FeedbackSection';
export type { FeedbackSectionProps } from './FeedbackSection';
export { MailboxSubmissionModal } from './MailboxSubmissionModal';
export type { MailboxSubmissionModalProps } from './MailboxSubmissionModal';
export { MailboxConfigModal } from './MailboxConfigModal';
export type { MailboxConfigModalProps } from './MailboxConfigModal';
export {
  DEFAULT_MAILBOX_FEEDBACKS,
  DEFAULT_MAILBOX_FORM_DATA,
  MAILBOX_CATEGORIES,
  MAILBOX_QR_FILENAME,
  MAILBOX_QR_IMAGE_URL,
  MAILBOX_STORAGE_KEYS,
} from './feedbackData';
export type { MailboxFormData } from './feedbackData';
export {
  buildCitizenFeedbackRecord,
  downloadMailboxQrImage,
  generateMailboxQrDataUrl,
  loadSavedFeedbackUrl,
  loadSavedMailboxFeedbacks,
  persistMailboxFeedbacks,
  resetCustomFeedbackUrl,
  saveCustomFeedbackUrl,
  shareMailboxLink,
} from './mailboxActions';
