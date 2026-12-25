/**
 * ==============================================================================
 * GOOGLE APPS SCRIPT - TIẾP NHẬN Ý KIẾN NHÂN DÂN (GOOGLE SHEET + DRIVE + EMAIL)
 * Mặt Trận Tổ Quốc Việt Nam Phường Bình Tiên (18 Khu phố)
 * ==============================================================================
 * TÍNH NĂNG:
 * 1. Lưu toàn bộ ý kiến vào tab `Y_KIEN_NHAN_DAN` (tự căn cột, bật xuống dòng).
 *    Nếu nội dung > 500 ký tự -> lưu toàn văn file .txt lên Drive + rút gọn kèm link.
 * 2. Lưu file Ghi âm & 1-10 Hình ảnh vào Google Drive (thư mục `Y_Kien_Nhan_Dan_Binh_Tien`).
 * 3. Tự động gửi EMAIL HTML xem trước đầy đủ nội dung đến TẤT CẢ người trong tab
 *    `NGUOI_NHAN_THONG_BAO` (tự do thêm/xóa nhiều Email ngay trên WebApp hoặc Sheet).
 *
 * CÁCH CẬP NHẬT GIỮ NGUYÊN LINK CŨ 100%:
 * 1. Dán đè code này vào Apps Script -> bấm Lưu (Ctrl+S).
 * 2. Bấm "Triển khai" -> "Quản lý các mục triển khai" -> biểu tượng Cây bút ->
 *    Phiên bản: "Phiên bản mới" -> bấm "Triển khai" (cấp thêm quyền gửi Email nếu Google hỏi).
 */

var FEEDBACK_SHEET_NAME = 'Y_KIEN_NHAN_DAN';
var HARDSHIP_SHEET_NAME = 'HO_TRO_KHO_KHAN';
var RECIPIENTS_SHEET_NAME = 'NGUOI_NHAN_THONG_BAO';
var DRIVE_ROOT_FOLDER_NAME = 'Y_Kien_Nhan_Dan_Binh_Tien';
var HARDSHIP_DRIVE_FOLDER_NAME = 'Ho_Tro_Kho_Khan_Binh_Tien';
var MAX_INLINE_CONTENT_LENGTH = 500;

var COLUMN_WIDTHS = [145, 145, 165, 115, 200, 105, 420, 195, 215, 130];
var HARDSHIP_COLUMN_WIDTHS = [140, 145, 105, 165, 175, 85, 200, 115, 400, 215, 130];

function hardshipStatusToLabel_(code) {
  if (code === 'dang_xac_minh' || code === 'Đang xác minh') return 'Đang xác minh';
  if (code === 'da_ho_tro' || code === 'Đã hỗ trợ') return 'Đã hỗ trợ';
  return 'Mới đề xuất';
}

function hardshipLabelToCode_(label) {
  if (label === 'Đang xác minh' || label === 'dang_xac_minh') return 'dang_xac_minh';
  if (label === 'Đã hỗ trợ' || label === 'da_ho_tro') return 'da_ho_tro';
  return 'moi_de_xuat';
}

function statusCodeToLabel_(code) {
  if (code === 'dang_xu_ly' || code === 'Đang xử lý') return 'Đang xử lý';
  if (code === 'da_giai_quyet' || code === 'Đã giải quyết') return 'Đã giải quyết';
  return 'Đã tiếp nhận';
}

function statusLabelToCode_(label) {
  if (label === 'Đang xử lý' || label === 'dang_xu_ly') return 'dang_xu_ly';
  if (label === 'Đã giải quyết' || label === 'da_giai_quyet') return 'da_giai_quyet';
  return 'da_tiep_nhan';
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

function formatSheetLayout_(sheet) {
  for (var c = 0; c < COLUMN_WIDTHS.length; c++) {
    sheet.setColumnWidth(c + 1, COLUMN_WIDTHS[c]);
  }
  sheet.getRange(1, 1, 1, COLUMN_WIDTHS.length)
    .setFontWeight('bold')
    .setBackground('#991b1b')
    .setFontColor('#ffffff')
    .setWrap(true)
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);
  sheet.setFrozenRows(1);

  // Gắn sẵn dropdown 3 trạng thái cho cột Trạng thái (cột J: J2:J1000)
  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Đã tiếp nhận', 'Đang xử lý', 'Đã giải quyết'], true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange('J2:J1000').setDataValidation(statusRule);
}

function getOrCreateFeedbackSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(FEEDBACK_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(FEEDBACK_SHEET_NAME);
    var headers = [
      'Mã ý kiến',
      'Thời gian gửi',
      'Họ và tên',
      'Số điện thoại',
      'Địa chỉ',
      'Khu phố',
      'Nội dung kiến nghị',
      'Link Ghi âm (Drive)',
      'Link Hình ảnh (Drive)',
      'Trạng thái'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  formatSheetLayout_(sheet);
  return sheet;
}

function getOrCreateRecipientsSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RECIPIENTS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RECIPIENTS_SHEET_NAME);
    sheet.getRange(1, 1, 1, 3).setValues([['Email nhận thông báo', 'Họ tên / Chức vụ', 'Trạng thái']]);
    sheet.getRange(1, 1, 1, 3)
      .setFontWeight('bold')
      .setBackground('#1e3a8a')
      .setFontColor('#ffffff');
    sheet.setColumnWidth(1, 260);
    sheet.setColumnWidth(2, 220);
    sheet.setColumnWidth(3, 100);
    sheet.setFrozenRows(1);

    // Tự động thêm email chủ sở hữu Google Sheet làm người nhận đầu tiên
    try {
      var ownerEmail = Session.getEffectiveUser().getEmail();
      if (ownerEmail) {
        sheet.appendRow([ownerEmail, 'Quản trị viên chính', 'Bật']);
      }
    } catch (e) {
      // ignore
    }
  }

  // Luôn đảm bảo cột C (C2:C200) có sẵn Dropdown 2 lựa chọn "Bật" / "Tắt"
  var toggleRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Bật', 'Tắt'], true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange('C2:C200').setDataValidation(toggleRule);
  return sheet;
}

function getAllRecipients_() {
  var sheet = getOrCreateRecipientsSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var email = String(values[i][0] || '').trim();
    if (!email || email.indexOf('@') < 0) continue;
    var name = String(values[i][1] || '').trim();
    var status = String(values[i][2] || 'Bật').trim();
    list.push({
      email: email,
      name: name || 'Cán bộ tiếp nhận',
      active: status.toLowerCase() !== 'tắt' && status.toLowerCase() !== 'off' && status.toLowerCase() !== 'false'
    });
  }
  return list;
}

function getOrCreateRootDriveFolder_() {
  var folders = DriveApp.getFoldersByName(DRIVE_ROOT_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(DRIVE_ROOT_FOLDER_NAME);
}

function saveBase64FileToDrive_(folder, base64Data, mimeType, fileName) {
  var cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  var bytes = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(bytes, mimeType || 'application/octet-stream', fileName);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return file.getUrl();
}

function saveTextFileToDrive_(folder, textContent, fileName) {
  var blob = Utilities.newBlob(textContent, 'text/plain; charset=utf-8', fileName);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return file.getUrl();
}

function sendFeedbackNotificationEmails_(info) {
  try {
    var recipients = getAllRecipients_().filter(function (r) { return r.active; });
    if (recipients.length === 0) return 0;

    var ssUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
    var subject = '🔔 [MTTQ Bình Tiên] Kiến nghị mới - ' + (info.khuPho || 'Phường Bình Tiên') + ' (' + info.senderName + ')';

    var mediaHtml = '';
    if (info.audioUrl) {
      mediaHtml += '<p style="margin:8px 0;">🎙️ <strong>File ghi âm:</strong> <a href="' + info.audioUrl + '" style="color:#b45309;font-weight:bold;">Bấm để nghe ghi âm (Google Drive)</a></p>';
    }
    if (info.imageUrls && info.imageUrls.length > 0) {
      var imgBtns = info.imageUrls.map(function (u, idx) {
        return '<a href="' + u + '" style="display:inline-block;margin:3px 6px 3px 0;padding:5px 10px;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:6px;text-decoration:none;font-weight:bold;font-size:12px;">📷 Xem ảnh ' + (idx + 1) + '</a>';
      }).join('');
      mediaHtml += '<p style="margin:8px 0;">🖼️ <strong>Hình ảnh đính kèm (' + info.imageUrls.length + '):</strong><br/>' + imgBtns + '</p>';
    }

    var htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">' +
        '<div style="background:#991b1b;color:#fef3c7;padding:16px 20px;">' +
          '<div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;opacity:0.9;">Ủy ban MTTQ Việt Nam Phường Bình Tiên</div>' +
          '<h2 style="margin:4px 0 0;font-size:18px;color:#ffffff;">KIẾN NGHỊ MỚI TỪ NHÂN DÂN</h2>' +
        '</div>' +
        '<div style="padding:18px 20px;background:#ffffff;color:#1e293b;font-size:14px;line-height:1.6;">' +
          '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:13px;">' +
            '<tr><td style="padding:6px 0;color:#64748b;width:130px;"><strong>Mã tiếp nhận:</strong></td><td style="padding:6px 0;font-family:monospace;font-weight:bold;">' + escapeHtml_(info.id) + '</td></tr>' +
            '<tr><td style="padding:6px 0;color:#64748b;"><strong>Thời gian gửi:</strong></td><td style="padding:6px 0;">' + escapeHtml_(info.createdAt) + '</td></tr>' +
            '<tr><td style="padding:6px 0;color:#64748b;"><strong>Người gửi:</strong></td><td style="padding:6px 0;font-weight:bold;">' + escapeHtml_(info.senderName) + '</td></tr>' +
            (info.phone ? '<tr><td style="padding:6px 0;color:#64748b;"><strong>Số điện thoại:</strong></td><td style="padding:6px 0;"><a href="tel:' + escapeHtml_(info.phone) + '" style="color:#047857;font-weight:bold;text-decoration:none;">' + escapeHtml_(info.phone) + '</a></td></tr>' : '') +
            '<tr><td style="padding:6px 0;color:#64748b;"><strong>Khu phố:</strong></td><td style="padding:6px 0;font-weight:bold;color:#991b1b;">' + escapeHtml_(info.khuPho) + '</td></tr>' +
            (info.address ? '<tr><td style="padding:6px 0;color:#64748b;"><strong>Địa chỉ:</strong></td><td style="padding:6px 0;">' + escapeHtml_(info.address) + '</td></tr>' : '') +
          '</table>' +
          '<div style="background:#f8fafc;border-left:4px solid #d97706;padding:12px 14px;border-radius:6px;margin-bottom:14px;">' +
            '<div style="font-size:11px;font-weight:bold;color:#92400e;text-transform:uppercase;margin-bottom:6px;">Nội dung kiến nghị:</div>' +
            '<div style="color:#0f172a;">' + escapeHtml_(info.fullContent) + '</div>' +
          '</div>' +
          mediaHtml +
          '<div style="margin-top:18px;padding-top:14px;border-top:1px solid #e2e8f0;">' +
            '<a href="' + ssUrl + '" style="display:inline-block;padding:10px 16px;background:#991b1b;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px;">Mở bảng tổng hợp Google Sheet</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    var emailAddresses = recipients.map(function (r) { return r.email; }).join(',');
    MailApp.sendEmail({
      to: emailAddresses,
      subject: subject,
      body: 'Kiến nghị mới từ ' + info.senderName + ' (' + info.khuPho + '): ' + info.fullContent,
      htmlBody: htmlBody,
      name: 'Mặt Trận Số Phường Bình Tiên'
    });
    return recipients.length;
  } catch (e) {
    return 0;
  }
}

function getOrCreateHardshipSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(HARDSHIP_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(HARDSHIP_SHEET_NAME);
    var headers = [
      'Mã đề xuất',
      'Thời gian gửi',
      'Khu phố',
      'Người đề xuất (KP)',
      'Họ tên người khó khăn',
      'Năm sinh',
      'Địa chỉ',
      'Số điện thoại',
      'Hoàn cảnh khó khăn',
      'Link Hình ảnh (Drive)',
      'Trạng thái'
    ];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  for (var c = 0; c < HARDSHIP_COLUMN_WIDTHS.length; c++) {
    sheet.setColumnWidth(c + 1, HARDSHIP_COLUMN_WIDTHS[c]);
  }
  sheet.getRange(1, 1, 1, HARDSHIP_COLUMN_WIDTHS.length)
    .setFontWeight('bold')
    .setBackground('#9f1239')
    .setFontColor('#ffffff')
    .setWrap(true)
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 32);
  sheet.setFrozenRows(1);

  var hStatusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Mới đề xuất', 'Đang xác minh', 'Đã hỗ trợ'], true)
    .setAllowInvalid(true)
    .build();
  sheet.getRange('K2:K1000').setDataValidation(hStatusRule);
  return sheet;
}

function getOrCreateHardshipDriveFolder_() {
  var folders = DriveApp.getFoldersByName(HARDSHIP_DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(HARDSHIP_DRIVE_FOLDER_NAME);
}

function sendHardshipNotificationEmails_(info) {
  try {
    var recipients = getAllRecipients_().filter(function (r) { return r.active; });
    if (recipients.length === 0) return 0;

    var ssUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
    var subject = '🚨 [MTTQ Bình Tiên] Đề xuất hỗ trợ khó khăn - ' + (info.khuPho || 'Phường Bình Tiên') + ' (' + info.personName + ')';

    var imgHtml = '';
    if (info.imageUrls && info.imageUrls.length > 0) {
      var imgBtns = info.imageUrls.map(function (u, idx) {
        return '<a href="' + u + '" style="display:inline-block;margin:3px 6px 3px 0;padding:5px 10px;background:#fff1f2;color:#be123c;border:1px solid #fecdd3;border-radius:6px;text-decoration:none;font-weight:bold;font-size:12px;">📷 Xem ảnh ' + (idx + 1) + '</a>';
      }).join('');
      imgHtml = '<p style="margin:10px 0;">🖼️ <strong>Hình ảnh hoàn cảnh (' + info.imageUrls.length + '):</strong><br/>' + imgBtns + '</p>';
    }

    var htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #fecdd3;border-radius:12px;overflow:hidden;">' +
        '<div style="background:#9f1239;color:#ffe4e6;padding:16px 20px;">' +
          '<div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;opacity:0.9;">Ủy ban MTTQ Việt Nam Phường Bình Tiên</div>' +
          '<h2 style="margin:4px 0 0;font-size:18px;color:#ffffff;">🚨 ĐỀ XUẤT HỖ TRỢ KHÓ KHĂN ĐỘT XUẤT</h2>' +
        '</div>' +
        '<div style="padding:18px 20px;background:#ffffff;color:#1e293b;font-size:14px;line-height:1.6;">' +
          '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:13px;">' +
            '<tr><td style="padding:5px 0;color:#64748b;width:155px;"><strong>Mã đề xuất:</strong></td><td style="padding:5px 0;font-family:monospace;font-weight:bold;">' + escapeHtml_(info.id) + '</td></tr>' +
            '<tr><td style="padding:5px 0;color:#64748b;"><strong>Thời gian gửi:</strong></td><td style="padding:5px 0;">' + escapeHtml_(info.createdAt) + '</td></tr>' +
            '<tr><td style="padding:5px 0;color:#64748b;"><strong>Khu phố đề xuất:</strong></td><td style="padding:5px 0;font-weight:bold;color:#9f1239;">' + escapeHtml_(info.khuPho) + '</td></tr>' +
            (info.proposer ? '<tr><td style="padding:5px 0;color:#64748b;"><strong>Cán bộ đề xuất:</strong></td><td style="padding:5px 0;">' + escapeHtml_(info.proposer) + '</td></tr>' : '') +
            '<tr><td style="padding:5px 0;color:#64748b;"><strong>Người khó khăn:</strong></td><td style="padding:5px 0;font-weight:bold;font-size:14px;">' + escapeHtml_(info.personName) + (info.birthYear ? ' (SN: ' + escapeHtml_(info.birthYear) + ')' : '') + '</td></tr>' +
            (info.phone ? '<tr><td style="padding:5px 0;color:#64748b;"><strong>Số điện thoại:</strong></td><td style="padding:5px 0;"><a href="tel:' + escapeHtml_(info.phone) + '" style="color:#047857;font-weight:bold;text-decoration:none;">' + escapeHtml_(info.phone) + '</a></td></tr>' : '') +
            (info.address ? '<tr><td style="padding:5px 0;color:#64748b;"><strong>Địa chỉ:</strong></td><td style="padding:5px 0;">' + escapeHtml_(info.address) + '</td></tr>' : '') +
          '</table>' +
          '<div style="background:#fff1f2;border-left:4px solid #e11d48;padding:12px 14px;border-radius:6px;margin-bottom:14px;">' +
            '<div style="font-size:11px;font-weight:bold;color:#9f1239;text-transform:uppercase;margin-bottom:6px;">Hoàn cảnh khó khăn đột xuất:</div>' +
            '<div style="color:#0f172a;">' + escapeHtml_(info.situation) + '</div>' +
          '</div>' +
          imgHtml +
          '<div style="margin-top:18px;padding-top:14px;border-top:1px solid #e2e8f0;">' +
            '<a href="' + ssUrl + '" style="display:inline-block;padding:10px 16px;background:#9f1239;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px;">Mở bảng tổng hợp Google Sheet</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    var emailAddresses = recipients.map(function (r) { return r.email; }).join(',');
    MailApp.sendEmail({
      to: emailAddresses,
      subject: subject,
      body: 'Đề xuất hỗ trợ khó khăn đột xuất (' + info.khuPho + ') - ' + info.personName + ': ' + info.situation,
      htmlBody: htmlBody,
      name: 'Mặt Trận Số Phường Bình Tiên'
    });
    return recipients.length;
  } catch (e) {
    return 0;
  }
}

function getAllHardshipCases_() {
  var sheet = getOrCreateHardshipSheet_();
  var lastRow = sheet.getLastRow();
  var list = [];
  if (lastRow > 1) {
    var values = sheet.getRange(2, 1, lastRow - 1, 11).getValues();
    for (var i = values.length - 1; i >= 0; i--) {
      var row = values[i];
      if (!row[0] && !row[4]) continue;
      list.push({
        id: String(row[0] || ('ht-' + (i + 2))),
        createdAt: String(row[1] || ''),
        khuPho: String(row[2] || ''),
        proposer: String(row[3] || ''),
        personName: String(row[4] || ''),
        birthYear: String(row[5] || ''),
        address: String(row[6] || ''),
        phone: String(row[7] || ''),
        situation: String(row[8] || ''),
        imageUrls: String(row[9] || '')
          .split(/\r?\n/)
          .map(function (s) { return s.trim(); })
          .filter(Boolean),
        status: hardshipLabelToCode_(String(row[10] || 'Mới đề xuất'))
      });
    }
  }
  return list;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET: Lấy danh sách ý kiến & danh sách người nhận thông báo Email
 */
function doGet(e) {
  try {
    var sheet = getOrCreateFeedbackSheet_();
    var recipients = getAllRecipients_();
    var lastRow = sheet.getLastRow();
    var list = [];
    if (lastRow > 1) {
      var values = sheet.getRange(2, 1, lastRow - 1, 10).getValues();
      for (var i = values.length - 1; i >= 0; i--) {
        var row = values[i];
        if (!row[0] && !row[6]) continue;
        list.push({
          id: String(row[0] || ('row-' + (i + 2))),
          createdAt: String(row[1] || ''),
          senderName: String(row[2] || 'Người dân ẩn danh'),
          phone: String(row[3] || ''),
          address: String(row[4] || ''),
          khuPho: String(row[5] || ''),
          content: String(row[6] || ''),
          audioUrl: String(row[7] || ''),
          imageUrls: String(row[8] || '')
            .split(/\r?\n/)
            .map(function (s) { return s.trim(); })
            .filter(Boolean),
          status: statusLabelToCode_(String(row[9] || 'Đã tiếp nhận'))
        });
      }
    }
    var hardshipCases = getAllHardshipCases_();
    return jsonOut_({ success: true, data: list, hardshipCases: hardshipCases, recipients: recipients });
  } catch (err) {
    return jsonOut_({ success: false, message: 'Lỗi đọc Google Sheet: ' + err.toString() });
  }
}

/**
 * POST: Tiếp nhận ý kiến mới / Cập nhật trạng thái / Thêm-Xóa Email nhận thông báo
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOut_({ success: false, message: 'Dữ liệu rỗng' });
    }
    var payload = JSON.parse(e.postData.contents);
    var action = payload.action || 'SUBMIT_FEEDBACK';

    if (action === 'ADD_RECIPIENT') {
      var newEmail = String(payload.email || '').trim().toLowerCase();
      var newName = String(payload.name || '').trim() || 'Cán bộ tiếp nhận';
      if (!newEmail || newEmail.indexOf('@') < 0) {
        return jsonOut_({ success: false, message: 'Địa chỉ Email không hợp lệ' });
      }
      var recSheet = getOrCreateRecipientsSheet_();
      var existing = getAllRecipients_();
      for (var k = 0; k < existing.length; k++) {
        if (existing[k].email.toLowerCase() === newEmail) {
          return jsonOut_({ success: true, message: 'Email này đã có trong danh sách!', recipients: existing });
        }
      }
      recSheet.appendRow([newEmail, newName, 'Bật']);
      return jsonOut_({ success: true, message: 'Đã thêm người nhận thông báo thành công!', recipients: getAllRecipients_() });
    }

    if (action === 'TOGGLE_RECIPIENT') {
      var togEmail = String(payload.email || '').trim().toLowerCase();
      var nextLabel = payload.active === false ? 'Tắt' : 'Bật';
      var tSheet = getOrCreateRecipientsSheet_();
      var tLast = tSheet.getLastRow();
      if (tLast > 1) {
        var tVals = tSheet.getRange(2, 1, tLast - 1, 1).getValues();
        for (var ti = 0; ti < tVals.length; ti++) {
          if (String(tVals[ti][0] || '').trim().toLowerCase() === togEmail) {
            tSheet.getRange(ti + 2, 3).setValue(nextLabel);
          }
        }
      }
      return jsonOut_({
        success: true,
        message: nextLabel === 'Bật' ? 'Đã bật nhận thông báo cho Email này!' : 'Đã tạm tắt nhận thông báo cho Email này!',
        recipients: getAllRecipients_()
      });
    }

    if (action === 'REMOVE_RECIPIENT') {
      var delEmail = String(payload.email || '').trim().toLowerCase();
      var rSheet = getOrCreateRecipientsSheet_();
      var rLast = rSheet.getLastRow();
      if (rLast > 1) {
        var rVals = rSheet.getRange(2, 1, rLast - 1, 1).getValues();
        for (var idx = rVals.length - 1; idx >= 0; idx--) {
          if (String(rVals[idx][0] || '').trim().toLowerCase() === delEmail) {
            rSheet.deleteRow(idx + 2);
          }
        }
      }
      return jsonOut_({ success: true, message: 'Đã xóa Email khỏi danh sách nhận thông báo!', recipients: getAllRecipients_() });
    }

    if (action === 'UPDATE_HARDSHIP_STATUS') {
      var hTargetId = String(payload.id || '');
      var hStatusLabel = hardshipStatusToLabel_(String(payload.status || 'moi_de_xuat'));
      var hSheet = getOrCreateHardshipSheet_();
      var hLast = hSheet.getLastRow();
      if (hLast > 1) {
        var hIds = hSheet.getRange(2, 1, hLast - 1, 1).getValues();
        for (var hr = 0; hr < hIds.length; hr++) {
          if (String(hIds[hr][0]) === hTargetId) {
            hSheet.getRange(hr + 2, 11).setValue(hStatusLabel);
            return jsonOut_({ success: true, message: 'Đã cập nhật trạng thái hỗ trợ!' });
          }
        }
      }
      return jsonOut_({ success: false, message: 'Không tìm thấy mã đề xuất' });
    }

    if (action === 'SUBMIT_HARDSHIP') {
      var hSheetSubmit = getOrCreateHardshipSheet_();
      var hId = payload.id || ('HT-' + new Date().getTime());
      var hNowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
      var hKhuPho = payload.khuPho || '';
      var hProposer = payload.proposer || '';
      var hPersonName = payload.personName || '';
      var hBirthYear = payload.birthYear || '';
      var hAddress = payload.address || '';
      var hPhone = payload.phone || '';
      var hRawSituation = String(payload.situation || '').trim();
      var hSheetSituation = hRawSituation;
      var hImageLinks = [];

      var hHasImages = Array.isArray(payload.images) && payload.images.length > 0;
      var hIsLong = hRawSituation.length > MAX_INLINE_CONTENT_LENGTH;

      if (hHasImages || hIsLong) {
        var hRoot = getOrCreateHardshipDriveFolder_();
        var hDateTag = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmm');
        var hSafeName = String(hPersonName).replace(/[\\/:*?"<>|]/g, '').slice(0, 30);
        var hSubFolder = hRoot.createFolder(hDateTag + '_' + hKhuPho + '_' + hSafeName);

        if (hIsLong) {
          var hFullDoc =
            'MÃ ĐỀ XUẤT: ' + hId + '\n' +
            'THỜI GIAN: ' + hNowStr + '\n' +
            'KHU PHỐ: ' + hKhuPho + (hProposer ? ' (' + hProposer + ')' : '') + '\n' +
            'NGƯỜI KHÓ KHĂN: ' + hPersonName + (hBirthYear ? ' - SN: ' + hBirthYear : '') + '\n' +
            'ĐỊA CHỈ: ' + hAddress + '\n' +
            'SĐT: ' + hPhone + '\n' +
            '--------------------------------------------------\n' +
            'HOÀN CẢNH KHÓ KHĂN CHI TIẾT:\n\n' +
            hRawSituation;
          var hFullUrl = saveTextFileToDrive_(hSubFolder, hFullDoc, 'hoan_canh_' + hId + '.txt');
          hSheetSituation = hRawSituation.slice(0, 400).trim() + '...\n\n📄 Xem toàn văn: ' + hFullUrl;
        }

        if (hHasImages) {
          var hMaxImgs = Math.min(payload.images.length, 10);
          for (var hi = 0; hi < hMaxImgs; hi++) {
            var hImg = payload.images[hi];
            if (hImg && hImg.base64) {
              var hImgUrl = saveBase64FileToDrive_(
                hSubFolder,
                hImg.base64,
                hImg.mimeType || 'image/jpeg',
                'hoan_canh_' + (hi + 1) + '_' + hId + '.jpg'
              );
              hImageLinks.push(hImgUrl);
            }
          }
        }
      }

      hSheetSubmit.appendRow([
        hId,
        hNowStr,
        hKhuPho,
        hProposer,
        hPersonName,
        hBirthYear,
        hAddress,
        hPhone ? ("'" + hPhone) : '',
        hSheetSituation,
        hImageLinks.join('\n'),
        'Mới đề xuất'
      ]);

      var hNewRow = hSheetSubmit.getLastRow();
      hSheetSubmit.getRange(2, 1, hNewRow - 1, 11)
        .setWrap(true)
        .setVerticalAlignment('top');

      var hNotified = sendHardshipNotificationEmails_({
        id: hId,
        createdAt: hNowStr,
        khuPho: hKhuPho,
        proposer: hProposer,
        personName: hPersonName,
        birthYear: hBirthYear,
        address: hAddress,
        phone: hPhone,
        situation: hRawSituation,
        imageUrls: hImageLinks
      });

      return jsonOut_({
        success: true,
        message: 'Đã tiếp nhận đề xuất hỗ trợ thành công!',
        data: {
          id: hId,
          createdAt: hNowStr,
          imageUrls: hImageLinks,
          notifiedCount: hNotified
        }
      });
    }

    var sheet = getOrCreateFeedbackSheet_();

    if (action === 'UPDATE_STATUS') {
      var targetId = String(payload.id || '');
      var newStatusLabel = statusCodeToLabel_(String(payload.status || 'da_tiep_nhan'));
      var lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var r = 0; r < ids.length; r++) {
          if (String(ids[r][0]) === targetId) {
            sheet.getRange(r + 2, 10).setValue(newStatusLabel);
            return jsonOut_({ success: true, message: 'Đã cập nhật trạng thái xử lý!' });
          }
        }
      }
      return jsonOut_({ success: false, message: 'Không tìm thấy mã ý kiến' });
    }

    // Mặc định: SUBMIT_FEEDBACK
    var id = payload.id || ('YK-' + new Date().getTime());
    var nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    var senderName = payload.senderName || 'Người dân ẩn danh';
    var phone = payload.phone || '';
    var address = payload.address || '';
    var khuPho = payload.khuPho || '';
    var rawContent = String(payload.content || '').trim();
    var sheetContent = rawContent;
    var audioUrl = '';
    var imageLinks = [];

    var hasAudio = payload.audio && payload.audio.base64;
    var hasImages = Array.isArray(payload.images) && payload.images.length > 0;
    var isLongContent = rawContent.length > MAX_INLINE_CONTENT_LENGTH;

    if (hasAudio || hasImages || isLongContent) {
      var rootFolder = getOrCreateRootDriveFolder_();
      var dateTag = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmm');
      var safeName = String(senderName).replace(/[\\/:*?"<>|]/g, '').slice(0, 30);
      var subFolder = rootFolder.createFolder(dateTag + '_' + khuPho + '_' + safeName);

      if (isLongContent) {
        var fullDocText =
          'MÃ TIẾP NHẬN: ' + id + '\n' +
          'THỜI GIAN: ' + nowStr + '\n' +
          'HỌ TÊN: ' + senderName + '\n' +
          'SĐT: ' + phone + '\n' +
          'ĐỊA CHỈ: ' + address + ' (' + khuPho + ')\n' +
          '--------------------------------------------------\n' +
          'NỘI DUNG KIẾN NGHỊ ĐẦY ĐỦ:\n\n' +
          rawContent;
        var fullTextUrl = saveTextFileToDrive_(subFolder, fullDocText, 'noi_dung_chi_tiet_' + id + '.txt');
        sheetContent = rawContent.slice(0, 400).trim() + '...\n\n📄 Xem toàn văn: ' + fullTextUrl;
      }

      if (hasAudio) {
        var audioExt = (payload.audio.mimeType || '').indexOf('mp4') >= 0 ? '.m4a' : '.webm';
        audioUrl = saveBase64FileToDrive_(
          subFolder,
          payload.audio.base64,
          payload.audio.mimeType || 'audio/webm',
          'ghi_am_' + id + audioExt
        );
      }

      if (hasImages) {
        var maxImages = Math.min(payload.images.length, 10);
        for (var i = 0; i < maxImages; i++) {
          var img = payload.images[i];
          if (img && img.base64) {
            var imgUrl = saveBase64FileToDrive_(
              subFolder,
              img.base64,
              img.mimeType || 'image/jpeg',
              'anh_' + (i + 1) + '_' + id + '.jpg'
            );
            imageLinks.push(imgUrl);
          }
        }
      }
    }

    sheet.appendRow([
      id,
      nowStr,
      senderName,
      phone ? ("'" + phone) : '',
      address,
      khuPho,
      sheetContent,
      audioUrl,
      imageLinks.join('\n'),
      'Đã tiếp nhận'
    ]);

    var newRowIndex = sheet.getLastRow();
    sheet.getRange(2, 1, newRowIndex - 1, 10)
      .setWrap(true)
      .setVerticalAlignment('top');

    // Gửi email thông báo xem trước đầy đủ nội dung đến tất cả người nhận trong tab NGUOI_NHAN_THONG_BAO
    var notifiedCount = sendFeedbackNotificationEmails_({
      id: id,
      createdAt: nowStr,
      senderName: senderName,
      phone: phone,
      address: address,
      khuPho: khuPho,
      fullContent: rawContent,
      audioUrl: audioUrl,
      imageUrls: imageLinks
    });

    return jsonOut_({
      success: true,
      message: 'Đã tiếp nhận ý kiến thành công!',
      data: {
        id: id,
        createdAt: nowStr,
        audioUrl: audioUrl,
        imageUrls: imageLinks,
        notifiedCount: notifiedCount
      }
    });
  } catch (err) {
    return jsonOut_({
      success: false,
      message: 'Lỗi xử lý máy chủ: ' + err.toString()
    });
  }
}
