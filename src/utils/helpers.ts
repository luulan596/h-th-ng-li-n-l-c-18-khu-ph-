import { Personnel } from '../types';

export function removeVietnameseTones(input: any): string {
  const str = String(input || '');
  if (!str) return '';
  let result = str;
  result = result.replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, 'a');
  result = result.replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, 'e');
  result = result.replace(/ì|í|ị|ỉ|ĩ/g, 'i');
  result = result.replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, 'o');
  result = result.replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, 'u');
  result = result.replace(/ỳ|ý|ỵ|ỷ|ỹ/g, 'y');
  result = result.replace(/đ/g, 'd');
  result = result.replace(/À|Á|Ạ|Ả|Ã|Â|Ầ|Ấ|Ậ|Ẩ|Ẫ|Ă|Ằ|Ắ|Ặ|Ẳ|Ẵ/g, 'A');
  result = result.replace(/È|É|Ẹ|Ẻ|Ẽ|Ê|Ề|Ế|Ệ|Ể|Ễ/g, 'E');
  result = result.replace(/Ì|Í|Ị|Ỉ|Ĩ/g, 'I');
  result = result.replace(/Ò|Ó|Ọ|Ỏ|Õ|Ô|Ồ|Ố|Ộ|Ổ|Ỗ|Ơ|Ờ|Ớ|Ợ|Ở|Ỡ/g, 'O');
  result = result.replace(/Ù|Ú|Ụ|Ủ|Ũ|Ư|Ừ|Ứ|Ự|Ử|Ữ/g, 'U');
  result = result.replace(/Ỳ|Ý|Ỵ|Ỷ|Ỹ/g, 'Y');
  result = result.replace(/Đ/g, 'D');
  return result.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function normalizeText(input: any): string {
  return removeVietnameseTones(input).toLowerCase().replace(/\s+/g, ' ').trim();
}

export function getStrictKhuPhoNumber(khuPhoInput: any): number | null {
  const str = normalizeText(khuPhoInput);
  if (!str) return null;
  if (
    str.includes('thuong truc') ||
    str.includes('co quan') ||
    str.includes('ubnd') ||
    str.includes('dang uy') ||
    str.includes('cong an') ||
    str.includes('tram y te') ||
    str.includes('quan su')
  ) {
    return null;
  }

  const exactMatch = str.match(/^(?:(?:kp\.?|khu\s*pho\.?)\s*)?0*(\d+)$/);
  if (exactMatch) {
    const num = parseInt(exactMatch[1], 10);
    return num > 0 ? num : null;
  }

  const embeddedMatch = str.match(/(?:^|[^a-z0-9])(?:kp\.?|khu\s*pho\.?)\s*0*(\d+)(?:$|[^0-9])/);
  if (embeddedMatch) {
    const num = parseInt(embeddedMatch[1], 10);
    return num > 0 ? num : null;
  }

  return null;
}

export function getKhuPhoNumber(khuPhoInput: any): number {
  const strictNum = getStrictKhuPhoNumber(khuPhoInput);
  if (strictNum !== null) return strictNum;
  const str = normalizeText(khuPhoInput);
  const match = str.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : 999;
}

function isCanhSatKhuVucText(text: string): boolean {
  if (!text) return false;
  return (
    text.includes('canh sat khu vuc') ||
    text.includes('canh sat kv') ||
    text.includes('cong an khu vuc') ||
    text.includes('cong an kv') ||
    /(^|[^a-z0-9])cskv([^a-z0-9]|$)/.test(text) ||
    /(^|[^a-z0-9])cakv([^a-z0-9]|$)/.test(text)
  );
}

function isBiThuChiBoText(cd: string, cdk: string): boolean {
  const stripNonMatch = (text: string) =>
    text
      .replace(/pho\s+bi\s+thu\s+chi\s+bo/g, '')
      .replace(/p\.\s*bi\s+thu\s+chi\s+bo/g, '')
      .replace(/bi\s+thu\s+chi\s+doan/g, '')
      .trim();

  const cdCleaned = stripNonMatch(cd);
  const cdkCleaned = stripNonMatch(cdk);

  if (cdCleaned.includes('bi thu chi bo') || cdkCleaned.includes('bi thu chi bo')) {
    return true;
  }

  // Hỗ trợ trường hợp chuc_danh_mat_tran ghi ngắn gọn 'Bí thư' và không phải chi đoàn thanh niên
  if (
    cdCleaned === 'bi thu' &&
    !cdk.includes('chi doan') &&
    !cdk.includes('thanh nien')
  ) {
    return true;
  }

  return false;
}

function isExternalNonMatTranText(text: string): boolean {
  if (!text) return false;
  if (isCanhSatKhuVucText(text)) return true;

  return (
    text.includes('truong khu pho') ||
    text.includes('pho khu pho') ||
    text.includes('ban dieu hanh khu pho') ||
    text.includes('to truong') ||
    text.includes('to pho') ||
    text.includes('khu doi') ||
    text.includes('dan quan') ||
    text.includes('bao ve dan pho') ||
    text.includes('bao ve antt') ||
    text.includes('an ninh trat tu') ||
    text.includes('cong an phuong') ||
    text.includes('tram y te') ||
    text.includes('ubnd phuong') ||
    text.includes('dang uy phuong')
  );
}

function hasExplicitBanCTMTMatTranTitle(cd: string): boolean {
  if (!cd) return false;
  if (isExternalNonMatTranText(cd)) return false;

  // Loại trừ các chức danh ngoài Ban CTMT ghi nhầm vào cột chuc_danh_mat_tran
  if (
    cd.includes('bi thu chi bo') ||
    cd.includes('pho bi thu') ||
    cd === 'bi thu'
  ) {
    return false;
  }

  if (
    cd === 'truong ban' ||
    cd === 'tb' ||
    cd.startsWith('truong ban') ||
    cd.includes('pho truong ban') ||
    cd.includes('pho ban') ||
    cd === 'ptb' ||
    cd.startsWith('p. truong ban') ||
    cd.startsWith('p.truong ban') ||
    cd.startsWith('p truong ban') ||
    cd === 'thanh vien' ||
    cd.includes('thanh vien ban') ||
    cd === 'uy vien' ||
    cd.startsWith('uy vien') ||
    cd.includes('ban ctmt') ||
    cd.includes('mat tran') ||
    cd.includes('dai dien cap uy') ||
    cd.includes('cap uy') ||
    hasBanCTMTFallbackRoleInKhac(cd, false)
  ) {
    return true;
  }

  return false;
}

function hasBanCTMTFallbackRoleInKhac(cdk: string, isCapUy?: boolean): boolean {
  if (isCapUy === true) return true;
  if (!cdk) return false;
  if (isExternalNonMatTranText(cdk)) return false;

  return (
    cdk.includes('dai dien cap uy') ||
    cdk.includes('chi hoi') ||
    cdk.includes('phu nu') ||
    cdk.includes('cuu chien binh') ||
    cdk.includes('doan thanh nien') ||
    cdk.includes('chi doan') ||
    cdk.includes('nguoi cao tuoi') ||
    cdk.includes('chu thap do') ||
    cdk.includes('khuyen hoc') ||
    cdk.includes('cong doan') ||
    cdk.includes('nong dan') ||
    cdk.includes('ca nhan tieu bieu') ||
    cdk.includes('nguoi co uy tin') ||
    cdk.includes('mat tran') ||
    cdk.includes('ban ctmt')
  );
}

/**
 * Quyết định có mặc định gán 'Thành viên' khi chuc_danh_mat_tran để trống từ DB hay không.
 * Không gán 'Thành viên' cho Cảnh sát khu vực, Bí thư Chi bộ mở rộng, các chức danh ngoài Ban CTMT hoặc bản ghi rỗng.
 */
export function shouldDefaultToThanhVien(
  rawCdMatTran: string,
  rawCdKhac: string,
  isCapUy?: boolean
): boolean {
  const cd = normalizeText(rawCdMatTran);
  if (cd) return false;

  const cdk = normalizeText(rawCdKhac);
  if (!cdk && !isCapUy) return false;
  if (isCanhSatKhuVucText(cdk)) return false;
  if (isExternalNonMatTranText(cdk)) return false;

  // Bí thư Chi bộ thuần (không có 'đại diện cấp ủy' và không đánh dấu isCapUy) không tự gán Thành viên
  if (isBiThuChiBoText('', cdk) && !cdk.includes('dai dien cap uy') && !isCapUy) {
    return false;
  }

  return hasBanCTMTFallbackRoleInKhac(cdk, isCapUy);
}

export function isChuyenVien(p: Personnel): boolean {
  if (!p) return false;
  const cdRaw = String((p as any).chuc_danh_mat_tran || p.chucDanhMatTran || '').toLowerCase().trim();
  const cdkRaw = String((p as any).chuc_danh_khac || p.chucDanhKhac || '').toLowerCase().trim();
  const id = String(p.id || '').toLowerCase();
  
  if (id.startsWith('cv-')) return true;
  if (cdRaw.includes('chuyên viên') || cdkRaw.includes('chuyên viên')) return true;
  
  const cd = removeVietnameseTones(cdRaw);
  const cdk = removeVietnameseTones(cdkRaw);
  return cd.includes('chuyen vien') || cdk.includes('chuyen vien');
}

export function isBanThuongTruc(p: Personnel): boolean {
  if (!p) return false;
  if (isChuyenVien(p)) return false;

  const cdRaw = String((p as any).chuc_danh_mat_tran || p.chucDanhMatTran || '').toLowerCase().trim();
  const cdNoTone = normalizeText(cdRaw);
  const cdkNoTone = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac || '');

  // 1. Chức danh Mặt trận chứa 'Chủ tịch' hoặc 'Phó Chủ tịch' hoặc 'Thường trực'
  if (
    cdRaw.includes('chủ tịch') ||
    cdRaw.includes('phó chủ tịch') ||
    cdNoTone.includes('chu tich') ||
    cdNoTone.includes('pho chu tich') ||
    cdNoTone.includes('thuong truc')
  ) {
    return true;
  }

  // Không nhận nhầm CSKV, Bí thư Chi bộ mở rộng hoặc liên hệ ngoài Mặt trận là Ban Thường trực nếu thiếu khu_pho
  if (
    isCanhSatKhuVucText(`${cdNoTone} ${cdkNoTone}`) ||
    isExternalNonMatTranText(`${cdNoTone} ${cdkNoTone}`) ||
    isBiThuChiBoText(cdNoTone, cdkNoTone)
  ) {
    return false;
  }

  // 2. Hoặc khu_pho === null (hoặc rỗng, undefined, 'Ban Thường trực') && !chuc_danh_mat_tran.includes('Chuyên viên')
  const kp = (p as any).khu_pho !== undefined ? (p as any).khu_pho : p.khuPho;
  const isKhuPhoNull = kp === null || kp === undefined || kp === '' || kp === 'Ban Thường trực';
  if (isKhuPhoNull && !cdRaw.includes('chuyên viên') && !cdNoTone.includes('chuyen vien')) {
    return true;
  }

  if (String(p.khuPho || '') === 'Ban Thường trực' || String(p.id || '').startsWith('btt-')) {
    return true;
  }

  return false;
}

/**
 * Nhận diện Cảnh sát khu vực dựa hoàn toàn trên chức danh thực tế (không dựa vào ID)
 */
export function isCanhSatKhuVuc(p: Personnel): boolean {
  if (!p || isBanThuongTruc(p) || isChuyenVien(p)) return false;
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  const cdk = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac);
  const combined = `${cd} ${cdk}`.trim();
  if (!combined) return false;

  return isCanhSatKhuVucText(combined);
}

/**
 * Nhận diện Bí thư Chi bộ dựa trên chức danh thực tế (loại trừ Phó Bí thư Chi bộ và Bí thư Chi đoàn)
 */
export function isBiThuChiBo(p: Personnel): boolean {
  if (!p || isBanThuongTruc(p) || isChuyenVien(p) || isCanhSatKhuVuc(p)) return false;
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  const cdk = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac);
  return isBiThuChiBoText(cd, cdk);
}

/**
 * Nhận diện Bí thư Chi bộ thuộc nhóm danh bạ liên hệ mở rộng (không kiêm chức danh trong Ban CTMT)
 */
export function isBiThuChiBoExtended(p: Personnel): boolean {
  if (!isBiThuChiBo(p)) return false;
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  const cdk = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac);

  // Nếu giữ chức danh Mặt trận hoặc là Đại diện cấp ủy trong Ban CTMT -> thuộc nhân sự Ban CTMT
  if (
    hasExplicitBanCTMTMatTranTitle(cd) ||
    cdk.includes('dai dien cap uy') ||
    p.isCapUy === true
  ) {
    return false;
  }

  return true;
}

/**
 * Phân biệt Danh bạ liên hệ mở rộng (Cảnh sát khu vực + Bí thư Chi bộ mở rộng) với nhân sự Ban CTMT
 */
export function isExtendedContact(p: Personnel): boolean {
  if (!p) return false;
  return isCanhSatKhuVuc(p) || isBiThuChiBoExtended(p);
}

/**
 * Xác định nhân sự thuộc Ban Công tác Mặt trận 18 Khu phố (thuần theo khu phố và chức danh, tuyệt đối không dùng ID)
 */
export function isBanCTMTKhuPho(p: Personnel): boolean {
  if (!p) return false;
  if (isBanThuongTruc(p) || isChuyenVien(p) || isCanhSatKhuVuc(p) || isBiThuChiBoExtended(p)) {
    return false;
  }

  // Bắt buộc thuộc một Khu phố hợp lệ (loại trừ Ban Thường trực, Cơ quan Mặt trận, UBND, Công an Phường...)
  const kpNum = getStrictKhuPhoNumber((p as any).khu_pho ?? p.khuPho);
  if (kpNum === null) return false;

  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  const cdk = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac);

  // 1. Có chức danh Ban CTMT rõ ràng trong chuc_danh_mat_tran
  if (hasExplicitBanCTMTMatTranTitle(cd)) {
    return true;
  }

  // 2. Nếu chuc_danh_mat_tran có ghi chức danh nhưng KHÔNG thuộc Ban CTMT (vd: Trưởng Khu phố, Phó Bí thư Chi bộ thuần, Khu đội trưởng...) -> loại
  if (cd) {
    return false;
  }

  // 3. Trường hợp chuc_danh_mat_tran để trống: chỉ tính là Ban CTMT nếu chuc_danh_khac là tổ chức thành viên/cấp ủy Ban CTMT hoặc isCapUy=true
  return hasBanCTMTFallbackRoleInKhac(cdk, p.isCapUy);
}

/**
 * Định dạng chức danh hiển thị:
 * Nếu có đồng thời cả chuc_danh_mat_tran và chuc_danh_khac: {chuc_danh_mat_tran} - {chuc_danh_khac}
 * Nếu chuc_danh_khac để trống hoặc NULL: chỉ hiển thị nguyên bản chuc_danh_mat_tran
 */
export function getCombinedRole(p: Personnel): string {
  if (!p) return 'Thành viên';
  const cdMatTranRaw = String((p as any).chuc_danh_mat_tran || p.chucDanhMatTran || '').trim();
  const cdKhacRaw = String((p as any).chuc_danh_khac || p.chucDanhKhac || '').trim();

  let baseMatTran = cdMatTranRaw;
  if (baseMatTran.toUpperCase() === 'TRƯỞNG BAN') baseMatTran = 'Trưởng ban';
  else if (baseMatTran.toUpperCase() === 'PHÓ TRƯỞNG BAN') baseMatTran = 'Phó Trưởng ban';
  else if (!baseMatTran) {
    if (isCanhSatKhuVuc(p)) baseMatTran = cdKhacRaw || 'Cảnh sát khu vực';
    else if (isBiThuChiBo(p)) baseMatTran = cdKhacRaw || 'Bí thư Chi bộ';
    else if (isPartyOfficial(p)) baseMatTran = cdKhacRaw || 'Đại diện Cấp ủy Chi bộ';
    else if (cdKhacRaw && cdKhacRaw !== 'null' && cdKhacRaw !== 'undefined') baseMatTran = cdKhacRaw;
    else baseMatTran = 'Thành viên';
  }

  if (cdKhacRaw && cdKhacRaw !== 'null' && cdKhacRaw !== 'undefined') {
    if (baseMatTran.toLowerCase() === cdKhacRaw.toLowerCase()) {
      return baseMatTran;
    }
    return `${baseMatTran} - ${cdKhacRaw}`;
  }

  return baseMatTran;
}

export function isKeyLeader(p: Personnel): boolean {
  if (!isBanCTMTKhuPho(p)) return false;
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  const isTruong = cd === 'truong ban' || cd === 'tb' || cd.startsWith('truong ban');
  const isPho = cd.includes('pho') || cd.includes('p.') || cd.startsWith('p ');
  return isTruong && !isPho;
}

export function isDeputyLeader(p: Personnel): boolean {
  if (!isBanCTMTKhuPho(p)) return false;
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);
  return (
    cd.includes('pho truong ban') ||
    cd.includes('pho ban') ||
    cd === 'ptb' ||
    cd.startsWith('p. truong ban') ||
    cd.startsWith('p.truong ban') ||
    cd.startsWith('p truong ban')
  );
}

export function isPartyOfficial(p: Personnel): boolean {
  if (!isBanCTMTKhuPho(p)) return false;
  if (isKeyLeader(p)) return false;
  if (isDeputyLeader(p)) return false;

  const cdk = normalizeText((p as any).chuc_danh_khac || p.chucDanhKhac);
  const cd = normalizeText((p as any).chuc_danh_mat_tran || p.chucDanhMatTran);

  // Exclude Youth Union (Chi đoàn Thanh niên)
  if (cdk.includes('chi doan') || cdk.includes('thanh nien') || cd.includes('chi doan')) {
    return false;
  }

  if (p.isCapUy === true) return true;

  const combined = `${cd} ${cdk}`;
  return (
    combined.includes('dai dien cap uy') ||
    combined.includes('cap uy') ||
    combined.includes('chi uy') ||
    combined.includes('chi bo') ||
    combined.includes('dang uy') ||
    combined.includes('bi thu')
  );
}

export function isThanhVien(p: Personnel): boolean {
  if (!isBanCTMTKhuPho(p)) return false;
  return !isKeyLeader(p) && !isDeputyLeader(p) && !isPartyOfficial(p);
}

/**
 * Tìm kiếm chuẩn hóa theo: Họ tên đầy đủ, họ tên không dấu, số điện thoại, khu phố và chức danh
 */
function includesNumberSafe(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (!/\d$/.test(needle)) {
    return haystack.includes(needle);
  }
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    const afterChar = haystack[idx + needle.length];
    if (!afterChar || !/\d/.test(afterChar)) {
      return true;
    }
    idx = haystack.indexOf(needle, idx + 1);
  }
  return false;
}

export function matchesSearchQuery(p: Personnel, rawSearch: string): boolean {
  const query = normalizeText(rawSearch);
  if (!query) return true;

  // 0. Nếu người dùng tìm đích danh một Khu phố ('kp1', 'kp01', 'kp 1', 'Khu phố 1', 'Khu phố 01'...)
  // -> So sánh chính xác theo số học và trả về ngay, tránh khớp nhầm Khu phố 10–18 qua chuỗi con
  const kpExactQueryMatch = query.match(/^(?:kp\.?|khu\s*pho\.?)\s*0*(\d+)$/);
  if (kpExactQueryMatch) {
    const targetKpNum = parseInt(kpExactQueryMatch[1], 10);
    if (!targetKpNum || targetKpNum <= 0) return false;
    const pKpNum = getStrictKhuPhoNumber((p as any).khu_pho ?? p.khuPho);
    return pKpNum !== null && pKpNum === targetKpNum;
  }

  // 1. Họ tên (hỗ trợ cả họ tên đầy đủ nhiều từ lẫn tìm theo từ đơn)
  const nameClean = normalizeText(p.hoTen);
  let matchName = false;
  if (query.includes(' ')) {
    matchName = includesNumberSafe(nameClean, query);
  } else {
    const nameWords = nameClean.split(' ').filter(Boolean);
    matchName = nameWords.some((word) => {
      if (word === query) return true;
      if (word.startsWith(query)) {
        if (query === 'huy' && word === 'huynh') return false;
        return true;
      }
      return false;
    });
  }

  // 2. Số điện thoại (khi có ít nhất 3 chữ số)
  const phoneClean = String(p.soDienThoai || '').replace(/\D/g, '');
  const queryDigits = query.replace(/\D/g, '');
  const matchPhone = queryDigits.length >= 3 && phoneClean.includes(queryDigits);

  // 3. Khu phố chung ('khu pho', 'kp') hoặc 'ban thuong truc'
  let matchKhuPho = false;
  if (query === 'khu pho' || query === 'kp') {
    matchKhuPho = getStrictKhuPhoNumber((p as any).khu_pho ?? p.khuPho) !== null;
  } else if (query.includes('thuong truc')) {
    matchKhuPho = isBanThuongTruc(p);
  }

  // 4. Chức danh (chức danh Mặt trận, chức danh khác, chức danh hiển thị gộp, viết tắt cskv)
  const roleCombined = normalizeText(
    `${(p as any).chuc_danh_mat_tran || p.chucDanhMatTran || ''} ${(p as any).chuc_danh_khac || p.chucDanhKhac || ''} ${getCombinedRole(p)}`
  );
  const matchRole =
    includesNumberSafe(roleCombined, query) ||
    (query === 'cskv' && isCanhSatKhuVuc(p));

  return matchName || matchPhone || matchKhuPho || matchRole;
}

export function formatPhoneNumber(phoneInput: any): string {
  const phone = String(phoneInput || '');
  if (!phone) return '';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}

export function getZaloLink(phoneInput: any): string {
  const phone = String(phoneInput || '');
  const cleaned = phone.replace(/\D/g, '');
  return `https://zalo.me/${cleaned}`;
}

export function getTelLink(phoneInput: any): string {
  const phone = String(phoneInput || '');
  const cleaned = phone.replace(/\D/g, '');
  return `tel:${cleaned}`;
}

export function getSmsLink(phoneInput: any): string {
  const phone = String(phoneInput || '');
  const cleaned = phone.replace(/\D/g, '');
  return `sms:${cleaned}`;
}

export function getGoogleMapsDirLink(addressInput: any): string {
  const address = String(addressInput || '');
  const fullAddress = address.includes('Phường Bình Tiên')
    ? (address.includes('TP.') || address.includes('Hồ Chí Minh') || address.includes('TP.HCM') ? address : `${address}, TP. Hồ Chí Minh`)
    : `${address}, Phường Bình Tiên, TP. Hồ Chí Minh`;
  const encodedAddress = encodeURIComponent(fullAddress);
  return `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
}
