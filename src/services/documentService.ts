/**
 * ==============================================================================
 * TẦNG DỮ LIỆU (DATA ACCESS LAYER) - DOCUMENT SERVICE
 * ==============================================================================
 * Quản lý danh sách Văn bản & Hướng dẫn công tác Mặt trận.
 * Kết nối Supabase (bảng `documents`) với kho Google Drive chính thức.
 * Hỗ trợ bộ nhớ đệm (localStorage) an toàn khi offline hoặc chưa tạo bảng.
 */

import { getSupabase } from './supabaseClient';

export const OFFICIAL_DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/folders/1EnGDeaHHViCFUFAwYAksB9FeQ6TT9c3K?usp=sharing';

export const SUPABASE_DOCS_BUCKET = 'van-ban';
export const MAX_STORAGE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

function sanitizeStorageFileName(originalName: string): string {
  const extMatch = originalName.match(/(\.[^.]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  const base = originalName
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return `${Date.now()}_${base || 'van_ban'}${ext}`;
}

/**
 * Upload file gốc (PDF, Word, Ảnh) lên Supabase Storage bucket `van-ban`
 * Trả về public URL để người dùng bấm Xem / Tải về mở ra ngay lập tức.
 */
export async function uploadDocumentToStorage(
  file: File
): Promise<{ success: boolean; publicUrl?: string; storagePath?: string; message: string }> {
  if (file.size > MAX_STORAGE_FILE_BYTES) {
    return {
      success: false,
      message: 'File vượt quá 15 MB. Vui lòng upload lên Google Drive và dán link vào ô Google Drive.',
    };
  }

  const supabase = getSupabase();
  if (!supabase) {
    return {
      success: false,
      message: 'Chưa kết nối Supabase Storage. Vui lòng dán link Google Drive.',
    };
  }

  try {
    const filePath = sanitizeStorageFileName(file.name);
    const { error: uploadErr } = await supabase.storage
      .from(SUPABASE_DOCS_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type || undefined,
      });

    if (uploadErr) {
      console.warn('[DocService] Lỗi upload Supabase Storage:', uploadErr.message);
      return {
        success: false,
        message: `Không upload được lên Supabase Storage (${uploadErr.message}).`,
      };
    }

    const { data: pubData } = supabase.storage
      .from(SUPABASE_DOCS_BUCKET)
      .getPublicUrl(filePath);

    return {
      success: true,
      publicUrl: pubData.publicUrl,
      storagePath: filePath,
      message: 'Đã tải file gốc lên Supabase Storage thành công!',
    };
  } catch (err: any) {
    console.warn('[DocService] Exception uploadDocumentToStorage:', err);
    return {
      success: false,
      message: err?.message || 'Lỗi khi tải file lên Supabase Storage.',
    };
  }
}

/**
 * Trích xuất URL tải xuống trực tiếp từ Google Drive hoặc Supabase Storage
 */
export function getGoogleDriveDownloadUrl(url?: string): string {
  if (!url) return OFFICIAL_DRIVE_FOLDER_URL;
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  }
  if (url.includes('/storage/v1/object/public/')) {
    if (url.includes('download=')) return url;
    return `${url}${url.includes('?') ? '&' : '?'}download=`;
  }
  return url;
}

export interface OfficialDocument {
  id: string;
  code: string;
  title: string;
  issueDate: string; // issue_date / release_date (YYYY-MM-DD hoặc DD/MM/YYYY)
  agency: string;
  summary: string;
  category: string;
  driveUrl?: string; // Supabase Storage public URL hoặc Google Drive link
  fileName?: string;
  fileSize?: number;
  highlights?: string[];
  isNew?: boolean;
  created_at?: string;
}

export const INITIAL_DOCUMENTS: OfficialDocument[] = [];

export const OFFICIAL_DOCUMENTS = INITIAL_DOCUMENTS;

const LOCAL_DOCS_KEY = 'mttq_documents_v2026_clean';

/**
 * Lấy danh sách văn bản từ cache cục bộ
 */
export function getLocalDocuments(): OfficialDocument[] {
  try {
    const raw = localStorage.getItem(LOCAL_DOCS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('[DocService] Lỗi đọc localStorage:', e);
  }
  return [];
}

/**
 * Lưu danh sách văn bản vào cache cục bộ
 */
export function setLocalDocuments(docs: OfficialDocument[]): void {
  try {
    localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(docs));
  } catch (e) {
    console.warn('[DocService] Lỗi ghi localStorage:', e);
  }
}

/**
 * Tải danh sách văn bản từ Supabase (bảng documents), tự động đồng bộ cache
 */
export async function fetchDocuments(): Promise<OfficialDocument[]> {
  const localList = getLocalDocuments();
  const supabase = getSupabase();

  if (!supabase) {
    return localList;
  }

  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('[DocService] Supabase query documents error (dùng local cache):', error.message);
      return localList;
    }

    if (Array.isArray(data)) {
      const formatted: OfficialDocument[] = data.map((item: any) => ({
        id: String(item.id || `doc-${Date.now()}`),
        code: item.code || item.so_hieu || '',
        title: item.title || item.tieu_de || 'Văn bản',
        issueDate: item.issue_date || item.release_date || item.ngay_ban_hanh || item.issueDate || '',
        agency: item.agency || item.co_quan || 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
        summary: item.summary || item.trich_yeu || item.noi_dung || '',
        category: item.category || item.danh_muc || 'Văn bản',
        driveUrl: item.drive_url || item.download_url || item.file_url || item.driveUrl || OFFICIAL_DRIVE_FOLDER_URL,
        fileName: item.file_name || undefined,
        fileSize: item.file_size ? Number(item.file_size) : undefined,
        highlights: Array.isArray(item.highlights) ? item.highlights : [],
        isNew: Boolean(item.is_new ?? item.isNew),
        created_at: item.created_at
      }));

      setLocalDocuments(formatted);
      return formatted;
    }

    return localList;
  } catch (err) {
    console.warn('[DocService] Ngoại lệ khi fetch documents từ Supabase:', err);
    return localList;
  }
}

/**
 * Lưu văn bản mới vào Supabase (bảng documents) và cập nhật cache cục bộ
 */
export async function saveDocument(docInput: {
  title: string;
  code?: string;
  issueDate: string;
  agency?: string;
  summary: string;
  category: string;
  driveUrl?: string;
  fileName?: string;
  fileSize?: number;
  isNew?: boolean;
}): Promise<{ success: boolean; data?: OfficialDocument; message: string }> {
  const isNewFlag = docInput.isNew !== undefined ? Boolean(docInput.isNew) : true;
  const newDoc: OfficialDocument = {
    id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    code: docInput.code?.trim() || 'VB-MTTQ',
    title: docInput.title.trim(),
    issueDate: docInput.issueDate.trim(),
    agency: docInput.agency?.trim() || 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
    summary: docInput.summary.trim(),
    category: docInput.category.trim() || 'Văn bản',
    driveUrl: docInput.driveUrl?.trim() || OFFICIAL_DRIVE_FOLDER_URL,
    fileName: docInput.fileName,
    fileSize: docInput.fileSize,
    isNew: isNewFlag,
    created_at: new Date().toISOString()
  };

  // 1. Cập nhật ngay vào local cache để phản hồi tức thì
  const currentLocal = getLocalDocuments();
  const updatedLocal = [newDoc, ...currentLocal.filter(d => d.id !== newDoc.id)];
  setLocalDocuments(updatedLocal);

  // 2. Ghi vào bảng `public.documents` trên Supabase
  const supabase = getSupabase();
  if (supabase) {
    try {
      const payloadStandard: any = {
        id: newDoc.id,
        code: newDoc.code,
        title: newDoc.title,
        issue_date: newDoc.issueDate,
        agency: newDoc.agency,
        summary: newDoc.summary,
        category: newDoc.category,
        drive_url: newDoc.driveUrl,
        file_name: newDoc.fileName || null,
        file_size: newDoc.fileSize || null,
        is_new: isNewFlag,
        created_at: newDoc.created_at
      };

      const res = await supabase
        .from('documents')
        .upsert([payloadStandard], { onConflict: 'id' })
        .select()
        .single();

      if (!res.error && res.data) {
        newDoc.id = String(res.data.id || newDoc.id);
        const refreshed = [newDoc, ...currentLocal.filter(d => d.id !== newDoc.id)];
        setLocalDocuments(refreshed);
        return {
          success: true,
          data: newDoc,
          message: 'Đã lưu văn bản lên máy chủ Supabase thành công!'
        };
      } else if (res.error) {
        console.warn('[DocService] Lỗi upsert documents trên Supabase:', res.error.message);
      }
    } catch (err) {
      console.warn('[DocService] Ngoại lệ khi upsert documents vào Supabase:', err);
    }
  }

  return {
    success: true,
    data: newDoc,
    message: 'Đã lưu văn bản vào hệ thống thành công!'
  };
}

/**
 * Cập nhật / Sửa / Thay thế văn bản đã đăng (đồng bộ trực tiếp lên bảng `public.documents` trên Supabase)
 */
export async function updateDocument(
  docId: string,
  docInput: {
    title: string;
    code?: string;
    issueDate: string;
    agency?: string;
    summary: string;
    category: string;
    driveUrl?: string;
    fileName?: string;
    fileSize?: number;
    isNew?: boolean;
  }
): Promise<{ success: boolean; data?: OfficialDocument; message: string }> {
  const currentLocal = getLocalDocuments();
  const existing = currentLocal.find((d) => d.id === docId);

  const updatedDoc: OfficialDocument = {
    id: docId,
    code: docInput.code?.trim() || existing?.code || 'VB-MTTQ',
    title: docInput.title.trim(),
    issueDate: docInput.issueDate.trim(),
    agency: docInput.agency?.trim() || existing?.agency || 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
    summary: docInput.summary.trim(),
    category: docInput.category.trim() || existing?.category || 'Văn bản',
    driveUrl: docInput.driveUrl?.trim() || existing?.driveUrl || OFFICIAL_DRIVE_FOLDER_URL,
    fileName: docInput.fileName !== undefined ? docInput.fileName : existing?.fileName,
    fileSize: docInput.fileSize !== undefined ? docInput.fileSize : existing?.fileSize,
    isNew: docInput.isNew !== undefined ? Boolean(docInput.isNew) : Boolean(existing?.isNew),
    created_at: existing?.created_at || new Date().toISOString(),
  };

  setLocalDocuments(currentLocal.map((d) => (d.id === docId ? updatedDoc : d)));

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase
        .from('documents')
        .update({
          code: updatedDoc.code,
          title: updatedDoc.title,
          issue_date: updatedDoc.issueDate,
          agency: updatedDoc.agency,
          summary: updatedDoc.summary,
          category: updatedDoc.category,
          drive_url: updatedDoc.driveUrl,
          file_name: updatedDoc.fileName || null,
          file_size: updatedDoc.fileSize || null,
          is_new: Boolean(updatedDoc.isNew),
        })
        .eq('id', docId);

      if (error) {
        console.warn('[DocService] Lỗi update documents trên Supabase:', error.message);
      }
    } catch (err) {
      console.warn('[DocService] Ngoại lệ updateDocument:', err);
    }
  }

  return {
    success: true,
    data: updatedDoc,
    message: 'Đã cập nhật văn bản thành công!',
  };
}

/**
 * Bật hoặc tắt nhãn nổi "MỚI" của một văn bản (đồng bộ trực tiếp cột `is_new` trên Supabase)
 */
export async function updateDocumentNewStatus(
  docId: string,
  isNew: boolean
): Promise<{ success: boolean; message: string }> {
  const currentLocal = getLocalDocuments();
  const updated = currentLocal.map((d) => (d.id === docId ? { ...d, isNew } : d));
  setLocalDocuments(updated);

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { error } = await supabase
        .from('documents')
        .update({ is_new: isNew })
        .eq('id', docId);
      if (error) {
        console.warn('[DocService] Lỗi cập nhật is_new trên Supabase:', error.message);
      }
    } catch (err) {
      console.warn('[DocService] Ngoại lệ updateDocumentNewStatus:', err);
    }
  }

  return {
    success: true,
    message: isNew ? 'Đã gắn nhãn MỚI cho văn bản!' : 'Đã tắt nhãn MỚI của văn bản!',
  };
}

/**
 * Xóa văn bản (dành cho Admin)
 */
export async function deleteDocument(docId: string): Promise<{ success: boolean; message: string }> {
  const currentLocal = getLocalDocuments();
  const updated = currentLocal.filter(d => d.id !== docId);
  setLocalDocuments(updated);

  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.from('documents').delete().eq('id', docId);
    } catch (err) {
      console.warn('[DocService] Lỗi khi xóa document trên Supabase:', err);
    }
  }

  return {
    success: true,
    message: 'Đã xóa văn bản thành công'
  };
}
