/**
 * ==============================================================================
 * MODULE ĐỊA CHỈ ĐỎ - DỮ LIỆU TRÍCH DẪN LỊCH SỬ & HẰNG SỐ
 * ==============================================================================
 * Tách riêng từ RedAddressDetailModal.tsx & RedAddressesView.tsx theo kiến trúc Modular.
 * Giữ nguyên 100% nội dung lịch sử, địa chỉ chuẩn xác và cấu trúc trường dữ liệu.
 */

import { RedSite } from '../../types';

export const RED_ASSET_VERSION = 'v2026_history_quotes';
export const RED_ASSET_VERSION_KEY = 'mt_red_asset_version';
export const RED_SITES_CACHE_KEY = 'mt_red_sites_data_v8';

export const RED_ADDRESS_CATEGORIES: string[] = [
  'Di tích Lịch sử Cấp Thành phố',
  'Di tích Lịch sử Cấp Quốc gia',
  'Địa chỉ truyền thống',
];

export interface NewRedSiteFormData {
  name: string;
  category: string;
  address: string;
  summary: string;
  history: string;
  imageUrl: string;
  lat: string;
  lng: string;
}

export const DEFAULT_NEW_RED_SITE_FORM: NewRedSiteFormData = {
  name: '',
  category: 'Di tích Lịch sử',
  address: '',
  summary: '',
  history: '',
  imageUrl: '',
  lat: '10.74825',
  lng: '106.63910',
};

export interface HistoricalExcerptProfile {
  name: string;
  exactAddress: string;
  categoryBadge: string;
  quotes: string[];
}

/**
 * Trích nội dung lịch sử chuẩn xác cho từng di tích lịch sử
 */
export function getHistoricalExcerptProfile(site: RedSite): HistoricalExcerptProfile | null {
  const nameLower = (site.name || '').toLowerCase();
  const query = (nameLower + ' ' + (site.address || '') + ' ' + site.id).toLowerCase();

  // 1. Nhà truyền thống cách mạng người Hoa (kiểm tra trước vì địa chỉ 91 Phạm Văn Chí cũng chứa chữ "phạm văn chí")
  if (
    query.includes('người hoa') ||
    query.includes('nguoi hoa') ||
    query.includes('lưu vinh') ||
    query.includes('red-site-2')
  ) {
    return {
      name: 'Nhà truyền thống cách mạng người Hoa',
      exactAddress: 'Số 91 đường Phạm Văn Chí',
      categoryBadge: 'Di tích Lịch sử Cấp Thành phố (QĐ số 4377/QĐ-UBND)',
      quotes: [
        'Với truyền thống yêu nước, truyền thống cách mạng, đồng bào người Việt cũng như người Hoa ở Quận 6, đã một lòng một dạ theo Đảng và trong suốt hai cuộc kháng chiến chống thực dân Pháp và đế quốc Mỹ, Quận 6 luôn là niềm tin, chỗ dựa vững chắc của Thành phố, nhiều vị lãnh đạo Trung ương, Thành ủy đã từng có thời gian hoạt động, chỉ đạo phong trào đấu tranh cách mạng tại địa bàn Quận 6 trong sự bảo vệ, đùm bọc, che chở của nhiều cơ sở cách mạng người Việt và người Hoa, trong đó có gia đình chú Lưu Vinh (Lưu Vinh Phong) - một gia đình người Hoa yêu nước quận 6.',
        'Có thể nói, căn nhà 91 Đường Phạm Văn Chí rất xứng đáng là một trong những địa chỉ đỏ của Quận 6 trong thời kỳ kháng chiến chống Mỹ cứu nước cũng như trong sự nghiệp xây dựng và bảo vệ Tổ quốc Việt Nam xã hội chủ nghĩa. Do giá trị lịch sử cũng như việc phát huy được giá trị trong công tác giáo dục truyền thống của căn nhà 91 Đường Phạm Văn Chí sau khi trở thành Nhà truyền thống người Hoa thành phố, nên ngày 15/10/2008, Ủy ban nhân dân thành phố Hồ Chí Minh đã ban hành Quyết định số 4377/QĐ-UBND công nhận căn nhà số 91 Phạm Văn Chí là Di tích lịch sử cấp Thành phố.',
      ],
    };
  }

  // 2. Hầm in bí mật của Ban Tuyên huấn Hoa vận
  if (
    query.includes('hoa vận') ||
    query.includes('hoa van') ||
    query.includes('gia phú') ||
    query.includes('hầm in') ||
    query.includes('red-site-3')
  ) {
    return {
      name: 'Hầm in bí mật của Ban Tuyên huấn Hoa vận',
      exactAddress: 'Số 341/10 Gia Phú, Phường Bình Tiên',
      categoryBadge: 'Di tích Lịch sử Cấp Quốc gia (QĐ số 2009/1998/QĐ-BVHTT)',
      quotes: [
        'Năm 1961, bộ phận Tuyên huấn của Ban cán sự Công vận người Hoa đã tổ chức một sở bí mật in truyền đơn bằng chữ Hoa ngay trong nội thành nhằm góp phần phổ biến kịp thời những tin tức thời sự nóng bỏng của quân và dân trên chiến trường, các chủ trương, chính sách của Mặt trận, cổ vũ, động viên phong trào đấu tranh của các tầng lớp nhân dân trong thành phố.',
        'Ngày 26/09/1998, Bộ Văn hóa Thông tin nay là Bộ Văn hóa, Thể dục, Thể thao đã ban hành Quyết định số 2009/1998/QĐ-BVHTT công nhận Di tích lịch sử Hầm bí mật in tài liệu của Ban Tuyên huấn Hoa vận trong thời kỳ chống Mỹ cứu nước tại số 341/10 đường Gia Phú, phường 1- quận 6.',
        'Địa chỉ này là nơi để nhân dân tham quan, tìm hiểu, nghiên cứu các giá trị về lịch sử, các hiện vật và truyền thống đấu tranh chống Mỹ của đồng bào Hoa quận 6, thành phố Hồ Chí Minh nói riêng và của dân tộc Việt Nam nói chung nhằm giáo dục truyền thống đấu tranh cách mạng cho nhân dân, cho các thế hệ thanh thiếu niên hôm nay và mai sau.',
      ],
    };
  }

  // 3. Mộ và Đền thờ ông Phạm Văn Chí (Đình Bình Hòa)
  if (nameLower.includes('phạm văn chí') || query.includes('bình hòa') || query.includes('red-site-1')) {
    return {
      name: 'Mộ và Đền thờ ông Phạm Văn Chí (Đình Bình Hòa)',
      exactAddress: 'Số 703 đường Phạm Văn Chí',
      categoryBadge: 'Di tích Lịch sử Cấp Thành phố (QĐ số 4301/QĐ-UBND)',
      quotes: [
        'Ông Phạm Văn Chí sinh trưởng tại làng Bình Đông (Chợ Lớn), xuất thân là một hương chức làng. Khi giặc Pháp xâm chiếm miền Đông Nam Việt, tuy chức phận nhỏ nhưng chí khí cao, ý thức được nhiệm vụ của công dân đối với quốc gia nên ông đã gia nhập phong trào chống xâm lăng của Trương Công Định và lãnh nhiệm vụ hoạt động trong vùng Chợ Lớn với nhiều chiến công oanh liệt. Ngày 10/10/2008, UBND thành phố Hồ Chí Minh ban hành Quyết định số 4301/QĐ-UBND về xếp hạng di tích lịch sử cấp thành phố đối với Mộ và Đền thờ ông Phạm Văn Chí.',
        'Di tích lịch sử Mộ và Đền thờ ông Phạm Văn Chí là nơi để nhân dân ghi nhớ, thờ phụng, tôn vinh công đức của tiền nhân; là nơi để nhân dân tham quan, tìm hiểu, nghiên cứu các giá trị về lịch sử, truyền thống đấu tranh chống ngoại xâm và truyền thống đấu tranh cách mạng của dân tộc.',
      ],
    };
  }

  return null;
}
