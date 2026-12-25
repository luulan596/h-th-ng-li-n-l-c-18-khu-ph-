/**
 * ==============================================================================
 * BỘ PHÂN TÍCH VĂN BẢN HÀNH CHÍNH VIỆT NAM 100% LOCAL (KHÔNG DÙNG API KEY)
 * ==============================================================================
 * Hỗ trợ:
 *  - Word (.docx) qua mammoth (nhanh < 0.2s)
 *  - PDF văn bản qua pdfjs-dist (nhanh < 0.5s)
 *  - PDF scan dấu đỏ / Ảnh chụp (.png, .jpg, .webp) qua tesseract.js OCR tiếng Việt
 * Tự động bóc tách theo Nghị định 30/2020/NĐ-CP:
 *  - Số hiệu văn bản (code)
 *  - Ngày ban hành (issueDate)
 *  - Cơ quan ban hành (agency)
 *  - Danh mục (category)
 *  - Tiêu đề (title) & Trích yếu (summary)
 */

export interface ParsedDocumentMetadata {
  title: string;
  code: string;
  issueDate: string;
  agency: string;
  category: string;
  summary: string;
  rawTextPreview: string;
  method: 'DOCX' | 'PDF_TEXT' | 'PDF_OCR' | 'IMAGE_OCR' | 'TEXT';
}

export type ParseProgressCallback = (status: string, percent?: number) => void;

function cleanLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

function stripFileExtension(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function extractTextFromDocx(file: File, onProgress?: ParseProgressCallback): Promise<string> {
  onProgress?.('Đang đọc nội dung file Word (.docx)...', 35);
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  onProgress?.('Đã trích xuất xong nội dung Word', 80);
  return result.value || '';
}

async function runOcrOnImageSource(
  source: File | HTMLCanvasElement,
  onProgress?: ParseProgressCallback
): Promise<string> {
  onProgress?.('Đang khởi tạo bộ nhận dạng chữ tiếng Việt (OCR)...', 40);
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('vie', 1, {
    logger: (m: any) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        const pct = Math.round(50 + m.progress * 45);
        onProgress?.(`Đang quét chữ tiếng Việt (OCR): ${Math.round(m.progress * 100)}%`, pct);
      } else if (m.status === 'loading language traineddata') {
        onProgress?.('Đang tải gói ngôn ngữ tiếng Việt (lần đầu ~5s)...', 45);
      }
    },
  });

  try {
    const { data } = await worker.recognize(source);
    return data?.text || '';
  } finally {
    await worker.terminate();
  }
}

async function extractTextFromPdf(
  file: File,
  onProgress?: ParseProgressCallback
): Promise<{ text: string; usedOcr: boolean }> {
  onProgress?.('Đang mở file PDF trên trình duyệt...', 20);
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;

  const pagesToRead = Math.min(pdf.numPages, 2);
  const pageLines: string[] = [];

  for (let p = 1; p <= pagesToRead; p++) {
    onProgress?.(`Đang đọc chữ trang ${p}/${pagesToRead} của PDF...`, 25 + p * 15);
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();

    // Gom text items theo tọa độ Y để giữ đúng từng dòng trên văn bản hành chính
    const rows = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items as any[]) {
      if (!item?.str || !item.str.trim()) continue;
      const y = Math.round((item.transform?.[5] || 0) / 5) * 5;
      const x = item.transform?.[4] || 0;
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y)!.push({ x, str: item.str });
    }

    const sortedYs = Array.from(rows.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const lineItems = rows.get(y)!.sort((a, b) => a.x - b.x);
      const joined = lineItems.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim();
      if (joined) pageLines.push(joined);
    }
  }

  const extractedText = pageLines.join('\n').trim();

  // Nếu PDF chữ có đủ ký tự -> dùng ngay không cần OCR
  if (extractedText.replace(/\s+/g, '').length >= 60) {
    onProgress?.('Đã đọc xong văn bản PDF', 85);
    return { text: extractedText, usedOcr: false };
  }

  // Nếu là PDF scan (ảnh dấu đỏ) -> render trang 1 ra canvas rồi chạy OCR tiếng Việt
  onProgress?.('Phát hiện PDF dạng ảnh scan — đang chuyển sang OCR tiếng Việt...', 35);
  const firstPage = await pdf.getPage(1);
  const viewport = firstPage.getViewport({ scale: 2.0 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { text: extractedText, usedOcr: false };
  }
  await firstPage.render({ canvasContext: ctx, viewport, canvas } as any).promise;
  const ocrText = await runOcrOnImageSource(canvas, onProgress);
  return { text: ocrText, usedOcr: true };
}

function detectCategory(text: string, code: string): string {
  const upperCode = code.toUpperCase();
  const upperText = text.toUpperCase();

  if (upperCode.includes('/KH-') || upperCode.includes('/KH ') || /\bKẾ HOẠCH\b/.test(upperText)) {
    return 'Kế hoạch';
  }
  if (upperCode.includes('/HD-') || /\bHƯỚNG DẪN\b/.test(upperText)) {
    return 'Hướng dẫn nghiệp vụ';
  }
  if (upperCode.includes('/TT-') || /\bTHÔNG TRI\b/.test(upperText)) {
    return 'Thông tri';
  }
  if (upperCode.includes('/NQ-') || /\bNGHỊ QUYẾT\b/.test(upperText) || /\bLUẬT SỐ\b/.test(upperText)) {
    return 'Luật & Nghị quyết';
  }
  if (upperCode.includes('/BB-') || /\bBIÊN BẢN\b/.test(upperText) || /\bBIỂU MẪU\b/.test(upperText) || /\bPHIẾU LẤY Ý KIẾN\b/.test(upperText)) {
    return 'Biểu mẫu';
  }
  if (upperCode.includes('/TB-') || /\bTHÔNG BÁO\b/.test(upperText)) {
    return 'Thông báo';
  }
  if (upperCode.includes('/QĐ-') || /\bQUYẾT ĐỊNH\b/.test(upperText)) {
    return 'Quyết định';
  }
  if (upperCode.includes('/BC-') || /\bBÁO CÁO\b/.test(upperText)) {
    return 'Báo cáo';
  }
  if (/\bĐIỀU LỆ\b/.test(upperText)) {
    return 'Điều lệ';
  }
  return 'Hướng dẫn nghiệp vụ';
}

export function parseVietnameseAdminText(rawText: string, fileName: string): Omit<ParsedDocumentMetadata, 'method'> {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter((l) => l.length > 0);

  const topBlock = lines.slice(0, 35).join('\n');

  // 1. Trích xuất SỐ HIỆU VĂN BẢN (vd: Số: 12/KH-MTTQ, Số 01/HD-MTTQ-BTT)
  let code = '';
  const codeMatch = topBlock.match(/S[ốo]\s*[:.]?\s*([0-9]{1,4}\s*\/\s*[0-9A-Za-zÀ-ỹĐđ\-]+)/i);
  if (codeMatch && codeMatch[1]) {
    code = codeMatch[1].replace(/\s+/g, '');
  } else {
    const altCode = topBlock.match(/\b([0-9]{1,4}\/[A-ZĐ]{2,6}(?:-[A-ZĐ0-9]{2,8})*)\b/);
    if (altCode && altCode[1]) code = altCode[1];
  }

  // 2. Trích xuất NGÀY BAN HÀNH (vd: ngày 25 tháng 12 năm 2026 -> 25/12/2026)
  let issueDate = '';
  const vnDateMatch = topBlock.match(/ng[àa]y\s*(\d{1,2})\s*th[áa]ng\s*(\d{1,2})\s*n[ăa]m\s*(\d{4})/i);
  if (vnDateMatch) {
    const d = vnDateMatch[1].padStart(2, '0');
    const m = vnDateMatch[2].padStart(2, '0');
    const y = vnDateMatch[3];
    issueDate = `${d}/${m}/${y}`;
  } else {
    const slashDateMatch = topBlock.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
    if (slashDateMatch) {
      issueDate = `${slashDateMatch[1].padStart(2, '0')}/${slashDateMatch[2].padStart(2, '0')}/${slashDateMatch[3]}`;
    }
  }
  if (!issueDate) {
    const now = new Date();
    issueDate = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  }

  // 3. Trích xuất CƠ QUAN BAN HÀNH (các dòng đầu trước "Số:", loại bỏ Quốc hiệu & Tiêu ngữ)
  let agency = '';
  const agencyLines: string[] = [];
  for (let i = 0; i < Math.min(lines.length, 10); i++) {
    const line = lines[i];
    const upper = line.toUpperCase();
    if (/^S[ỐO]\s*[:.]/i.test(line) || /NGÀY\s+\d{1,2}\s+THÁNG/i.test(upper)) break;

    // Loại bỏ phần Quốc hiệu / Tiêu ngữ nếu bị ghép cùng 1 dòng với tên cơ quan
    let stripped = line
      .replace(/CỘNG\s+HÒA\s+XÃ\s+HỘI\s+CHỦ\s+NGHĨA\s+VIỆT\s+NAM/gi, '')
      .replace(/Độc\s+lập\s*[-–—]\s*Tự\s+do\s*[-–—]\s*Hạnh\s+phúc/gi, '')
      .replace(/[_\-–—*]{3,}/g, '')
      .trim();

    if (stripped.length >= 4 && /[A-ZÀ-Ỹ]{3,}/.test(stripped)) {
      agencyLines.push(stripped);
      if (agencyLines.length >= 2) break;
    }
  }
  if (agencyLines.length > 0) {
    agency = agencyLines.join(' - ');
  } else {
    agency = 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên';
  }

  // 4. Trích xuất TIÊU ĐỀ & TRÍCH YẾU
  const DOC_TYPE_HEADERS = [
    'KẾ HOẠCH',
    'HƯỚNG DẪN',
    'THÔNG BÁO',
    'QUYẾT ĐỊNH',
    'THÔNG TRI',
    'NGHỊ QUYẾT',
    'BÁO CÁO',
    'BIÊN BẢN',
    'CÔNG VĂN',
    'THƯ MỜI',
    'GIẤY MỜI',
    'CHƯƠNG TRÌNH',
    'QUY CHẾ',
    'TỜ TRÌNH',
    'ĐIỀU LỆ',
  ];

  let title = '';
  let titleLineIndex = -1;

  // Cách 1: Tìm dòng tiêu đề loại văn bản (vd: KẾ HOẠCH / HƯỚNG DẪN ...) + 1-2 dòng trích yếu ngay dưới
  for (let i = 0; i < Math.min(lines.length, 25); i++) {
    const upper = lines[i].toUpperCase();
    const matchedType = DOC_TYPE_HEADERS.find((t) => upper === t || upper.startsWith(`${t} `));
    if (matchedType) {
      titleLineIndex = i;
      const parts = [lines[i]];
      for (let j = i + 1; j <= Math.min(lines.length - 1, i + 3); j++) {
        const nextLine = lines[j];
        if (
          nextLine.length < 4 ||
          /^[_\-–—*]{3,}$/.test(nextLine) ||
          /^(Kính gửi|Căn cứ|Thực hiện|I\.|1\.|Điều\s+1)/i.test(nextLine)
        ) {
          break;
        }
        parts.push(nextLine);
      }
      title = parts.join(' ').replace(/\s+/g, ' ').trim();
      break;
    }
  }

  // Cách 2: Nếu là Công văn có "V/v ..." hoặc "Về việc ..."
  if (!title) {
    const vvIndex = lines.findIndex((l) => /^(V\/v|Về việc)\b/i.test(l));
    if (vvIndex >= 0) {
      titleLineIndex = vvIndex;
      const parts = [lines[vvIndex]];
      if (lines[vvIndex + 1] && !/^(Kính gửi|Căn cứ)/i.test(lines[vvIndex + 1])) {
        parts.push(lines[vvIndex + 1]);
      }
      title = parts.join(' ').replace(/^V\/v\s*[:.]?\s*/i, 'Về việc ').trim();
    }
  }

  if (!title) {
    title = stripFileExtension(fileName);
  }

  // 5. Danh mục
  const category = detectCategory(`${title}\n${topBlock}`, code);

  // 6. Trích yếu / Tóm tắt ngắn
  let summary = '';
  const bodyStart = titleLineIndex >= 0 ? titleLineIndex + 1 : 4;
  const bodySnippet = lines
    .slice(bodyStart, bodyStart + 8)
    .filter((l) => l.length > 15 && !/^[_\-–—*]{3,}$/.test(l))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (bodySnippet) {
    summary = bodySnippet.length > 260 ? `${bodySnippet.slice(0, 257)}...` : bodySnippet;
  } else {
    summary = title;
  }

  return {
    title,
    code,
    issueDate,
    agency,
    category,
    summary,
    rawTextPreview: rawText.slice(0, 800),
  };
}

/**
 * Hàm chính: Nhận file PDF / Word (.docx) / Ảnh scan -> trích xuất tự động 100% Local
 */
export async function parseUploadedDocumentLocal(
  file: File,
  onProgress?: ParseProgressCallback
): Promise<ParsedDocumentMetadata> {
  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();

  let rawText = '';
  let method: ParsedDocumentMetadata['method'] = 'TEXT';

  if (lowerName.endsWith('.docx') || mime.includes('wordprocessingml')) {
    rawText = await extractTextFromDocx(file, onProgress);
    method = 'DOCX';
  } else if (lowerName.endsWith('.pdf') || mime === 'application/pdf') {
    const pdfRes = await extractTextFromPdf(file, onProgress);
    rawText = pdfRes.text;
    method = pdfRes.usedOcr ? 'PDF_OCR' : 'PDF_TEXT';
  } else if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp|bmp)$/.test(lowerName)
  ) {
    rawText = await runOcrOnImageSource(file, onProgress);
    method = 'IMAGE_OCR';
  } else {
    rawText = await file.text();
    method = 'TEXT';
  }

  onProgress?.('Đang phân tích số hiệu, ngày ban hành, trích yếu...', 95);
  const parsed = parseVietnameseAdminText(rawText, file.name);
  onProgress?.('Hoàn tất trích xuất tự động!', 100);

  return {
    ...parsed,
    method,
  };
}
