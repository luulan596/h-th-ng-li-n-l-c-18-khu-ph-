/**
 * ==============================================================================
 * MODULE HỘP THƯ GÓP Ý - DỮ LIỆU MẶC ĐỊNH & HẰNG SỐ
 * ==============================================================================
 * Tách riêng từ DemocraticMailboxView.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% dữ liệu mặc định, khóa localStorage, link QR và kiểu dữ liệu.
 */

import { CitizenFeedback } from '../../types';

export const MAILBOX_STORAGE_KEYS = {
  CUSTOM_URL: 'mt_feedback_custom_url',
  FEEDBACK_LIST: 'mt_citizen_feedbacks_v1',
} as const;

export const MAILBOX_QR_IMAGE_URL =
  'https://lh3.googleusercontent.com/d/1x_jC7JnkOu4aYHuBQy4G_EARRhccp0-g';

export const MAILBOX_QR_FILENAME = 'QR_Hop_Thu_Dan_Chu_Co_So_Binh_Tien.png';

export const MAILBOX_CATEGORIES: string[] = [
  'Đô thị & Môi trường',
  'An ninh trật tự',
  'Cải cách hành chính',
  'An sinh xã hội & Mặt trận',
  'Hiến kế xây dựng địa phương',
  'Ý kiến khác',
];

export interface MailboxFormData {
  fullName: string;
  isAnonymous: boolean;
  phone: string;
  email: string;
  khuPho: string;
  category: string;
  title: string;
  content: string;
}

export const DEFAULT_MAILBOX_FORM_DATA: MailboxFormData = {
  fullName: '',
  isAnonymous: false,
  phone: '',
  email: '',
  khuPho: 'Khu phố 1',
  category: 'Đô thị & Môi trường',
  title: '',
  content: '',
};

export const DEFAULT_MAILBOX_FEEDBACKS: CitizenFeedback[] = [
  {
    id: 'fb-1',
    senderName: 'Nguyễn Văn Hòa',
    isAnonymous: false,
    phone: '0903123456',
    khuPho: 'Khu phố 3',
    category: 'Đô thị & Môi trường',
    title: 'Đề xuất tăng cường thu gom rác tại hẻm 124 đường Gia Phú',
    content:
      'Kính gửi Ban Công tác Mặt trận và UBND Phường, hiện tại tại đầu hẻm 124 Gia Phú lượng rác sinh hoạt dồn ứ vào các buổi chiều, kính mong chính quyền phối hợp đơn vị vệ sinh môi trường tăng cường chuyến thu gom lúc 17h.',
    createdAt: '2026-08-20 09:30',
    status: 'da_giai_quyet',
  },
  {
    id: 'fb-2',
    senderName: 'Người dân ẩn danh',
    isAnonymous: true,
    khuPho: 'Khu phố 7',
    category: 'An ninh trật tự',
    title: 'Góp ý hệ thống camera an ninh và chiếu sáng công cộng',
    content:
      'Đoạn đường nhánh gần công viên khu phố 7 vào ban đêm đèn đường hơi tối, mong Mặt trận khu phố phối hợp lắp thêm camera an ninh và bóng đèn led chiếu sáng phục vụ bà con đi lại an toàn.',
    createdAt: '2026-08-22 14:15',
    status: 'dang_xu_ly',
  },
  {
    id: 'fb-3',
    senderName: 'Trần Thị Mai',
    isAnonymous: false,
    phone: '0918765432',
    khuPho: 'Khu phố 12',
    category: 'An sinh xã hội & Mặt trận',
    title: 'Biểu dương hoạt động chăm lo học bổng cho con em khó khăn',
    content:
      'Gia đình rất cảm kích sự quan tâm của Ban Công tác Mặt trận Khu phố 12 đã trao học bổng Nguyễn Hữu Thọ kịp thời cho các cháu đầu năm học mới. Kính chúc các cô chú cán bộ nhiều sức khỏe.',
    createdAt: '2026-08-24 16:45',
    status: 'da_tiep_nhan',
  },
];
