/**
 * ==============================================================================
 * MODULE TIỆN ÍCH - THƯ VIỆN SỐ VĂN BẢN / HƯỚNG DẪN CÔNG TÁC (2 CẤP)
 * ==============================================================================
 * Thiết kế theo phong cách "Thư viện số":
 * - Thanh tìm kiếm tròn gọn trên cùng (tìm xuyên suốt mọi thư mục).
 * - Thanh tab trượt ngang (Kệ thư viện · Văn bản MỚI · Tất cả tài liệu).
 * - Kệ thư mục (thẻ kem nhạt + icon sách đỏ + số lượng tài liệu + mũi tên >)
 *   hiển thị ĐÚNG 100% theo danh mục `category` do Admin quản lý (không đoán bừa).
 * - Khóa chặt 2 lớp quyền Admin (`checkIsAdmin()`) cho: Di chuyển văn bản,
 *   Tạo danh mục mới, Đổi tên thư mục, Thêm / Sửa / Thay thế / Tắt MỚI / Xóa.
 * - Tự động `.trim()` và chặn trùng tên danh mục không phân biệt hoa/thường.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Library,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  DocumentStatSummary,
  MAX_STORAGE_FILE_BYTES,
  OFFICIAL_DRIVE_FOLDER_URL,
  OfficialDocument,
  deleteDocument,
  fetchDocumentStatsMap,
  getGoogleDriveDownloadUrl,
  saveDocument,
  trackUsageEvent,
  updateDocument,
  updateDocumentNewStatus,
  uploadDocumentToStorage,
} from '../../services';
import { parseUploadedDocumentLocal } from '../../utils/documentParser';
import { removeVietnameseTones } from '../../utils/helpers';
import {
  AdminAuthGuardModal,
  checkIsAdmin,
  clearAdminSession,
  subscribeAdminAuthChange,
} from '../../components/AdminAuthGuardModal';
import {
  BASE_DOC_CATEGORY_OPTIONS,
  DocumentFormState,
  createDefaultDocForm,
  extractDocYear,
  formatDocDate,
  getDocTimestamp,
  toHtmlDateValue,
} from './utilitiesConfig';
import { DocumentFormModal } from './DocumentFormModal';
import {
  CreateCategoryModal,
  MoveDocumentModal,
  RenameCategoryModal,
  hasDuplicateCategoryName,
} from './DocumentCategoryModals';

const CUSTOM_CATEGORIES_KEY = 'mt_doc_custom_categories_v1';

function loadCustomCategories(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((c) => String(c || '').trim()).filter(Boolean);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function persistCustomCategories(list: string[]): void {
  try {
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export interface DocumentLibraryPanelProps {
  documents: OfficialDocument[];
  isFetchingDocs: boolean;
  onDocumentsChange: React.Dispatch<React.SetStateAction<OfficialDocument[]>>;
  onShowToast: (msg: string) => void;
  onOpenDocumentAnalytics: () => void;
}

export const DocumentLibraryPanel: React.FC<DocumentLibraryPanelProps> = ({
  documents,
  isFetchingDocs,
  onDocumentsChange,
  onShowToast,
  onOpenDocumentAnalytics,
}) => {
  // Tab cấp 1 của Thư viện số
  const [libraryTab, setLibraryTab] = useState<'SHELF' | 'NEW' | 'ALL'>('SHELF');
  // Thư mục đang mở (null = đang xem Kệ thư viện)
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [visibleDocCount, setVisibleDocCount] = useState(10);
  const [selectedDocYear, setSelectedDocYear] = useState<string>('ALL');
  const [docSortOrder, setDocSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');

  // Các danh mục trống do Admin tự tạo trước
  const [customCategories, setCustomCategories] = useState<string[]>(loadCustomCategories);

  // Lượt xem / tải từng văn bản
  const [docStatsMap, setDocStatsMap] = useState<Record<string, DocumentStatSummary>>({});

  // Trạng thái Quản trị Văn bản
  const [isDocAdminMode, setIsDocAdminMode] = useState(false);
  const [isDocAuthOpen, setIsDocAuthOpen] = useState(false);
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [selectedDocFile, setSelectedDocFile] = useState<File | null>(null);
  const [isParsingDocFile, setIsParsingDocFile] = useState(false);
  const [parseDocProgress, setParseDocProgress] = useState<{
    status: string;
    percent: number;
  } | null>(null);
  const [parseDocMethod, setParseDocMethod] = useState<string | null>(null);
  const [newDocForm, setNewDocForm] = useState<DocumentFormState>(() => createDefaultDocForm());

  // 3 Modal quản lý danh mục (chỉ mở khi là Admin)
  const [movingDoc, setMovingDoc] = useState<OfficialDocument | null>(null);
  const [isMovingDoc, setIsMovingDoc] = useState(false);
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [renamingCategory, setRenamingCategory] = useState<string | null>(null);
  const [isRenamingCategory, setIsRenamingCategory] = useState(false);

  const isEffectiveAdmin = isDocAdminMode && checkIsAdmin();

  useEffect(() => {
    return subscribeAdminAuthChange(() => {
      if (!checkIsAdmin()) {
        setIsDocAdminMode(false);
        setMovingDoc(null);
        setIsCreateCategoryOpen(false);
        setRenamingCategory(null);
        setIsAddDocModalOpen(false);
      }
    });
  }, []);

  useEffect(() => {
    fetchDocumentStatsMap().then(setDocStatsMap).catch(() => {});
  }, []);

  useEffect(() => {
    setVisibleDocCount(10);
  }, [libraryTab, selectedFolder, docSearchQuery, selectedDocYear, docSortOrder]);

  // Danh sách các hộp thư mục thực tế (từ documents.category + customCategories của Admin, khử trùng không phân biệt hoa/thường)
  const folderEntries = useMemo(() => {
    const map = new Map<string, { name: string; count: number; newCount: number }>();

    const registerCategory = (rawName: string, isDocItem: boolean, isNew: boolean) => {
      const trimmed = (rawName || 'Chưa phân loại').trim();
      const key = trimmed.toLowerCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: trimmed,
          count: isDocItem ? 1 : 0,
          newCount: isDocItem && isNew ? 1 : 0,
        });
      } else if (isDocItem) {
        existing.count += 1;
        if (isNew) existing.newCount += 1;
      }
    };

    documents.forEach((d) => registerCategory(d.category || 'Chưa phân loại', true, Boolean(d.isNew)));
    customCategories.forEach((c) => registerCategory(c, false, false));

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [documents, customCategories]);

  const existingCategoryNames = useMemo(
    () => folderEntries.map((f) => f.name),
    [folderEntries]
  );

  const formCategoryOptions = useMemo(() => {
    const combined = [...existingCategoryNames, ...BASE_DOC_CATEGORY_OPTIONS];
    const seen = new Set<string>();
    const unique: string[] = [];
    for (const c of combined) {
      const t = c.trim();
      if (!t) continue;
      const key = t.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(t);
      }
    }
    return unique;
  }, [existingCategoryNames]);

  const availableDocYears = useMemo(() => {
    const years = new Set<string>();
    documents.forEach((d) => {
      const y = extractDocYear(d.issueDate);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [documents]);

  const newDocsCount = useMemo(() => documents.filter((d) => Boolean(d.isNew)).length, [documents]);

  const isSearching = docSearchQuery.trim().length > 0;
  const showShelfView = libraryTab === 'SHELF' && !selectedFolder && !isSearching;

  const filteredDocs = useMemo(() => {
    const q = removeVietnameseTones(docSearchQuery.trim()).toLowerCase();
    return documents
      .filter((doc) => {
        if (!isSearching) {
          if (libraryTab === 'NEW' && !doc.isNew) return false;
          if (libraryTab === 'SHELF' && selectedFolder) {
            const docCat = (doc.category || 'Chưa phân loại').trim().toLowerCase();
            if (docCat !== selectedFolder.trim().toLowerCase()) return false;
          }
        }
        if (selectedDocYear !== 'ALL' && extractDocYear(doc.issueDate) !== selectedDocYear) {
          return false;
        }
        if (!q) return true;
        const haystack = removeVietnameseTones(
          `${doc.title || ''} ${doc.code || ''} ${doc.summary || ''} ${doc.agency || ''} ${doc.category || ''}`
        ).toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (docSortOrder === 'NEWEST') {
          if (Boolean(a.isNew) !== Boolean(b.isNew)) return a.isNew ? -1 : 1;
          return getDocTimestamp(b) - getDocTimestamp(a);
        }
        return getDocTimestamp(a) - getDocTimestamp(b);
      });
  }, [documents, libraryTab, selectedFolder, isSearching, docSearchQuery, selectedDocYear, docSortOrder]);

  const displayedDocs = useMemo(
    () => filteredDocs.slice(0, visibleDocCount),
    [filteredDocs, visibleDocCount]
  );

  const remainingDocsCount = Math.max(0, filteredDocs.length - visibleDocCount);

  const handleTrackDocAction = (doc: OfficialDocument, eventType: 'doc_view' | 'doc_download') => {
    trackUsageEvent(eventType, doc.id, doc.title);
    setDocStatsMap((prev) => {
      const cur = prev[doc.id] || {
        views: 0,
        downloads: 0,
        uniqueViewDevices: 0,
        uniqueDownloadDevices: 0,
      };
      return {
        ...prev,
        [doc.id]: {
          ...cur,
          views: eventType === 'doc_view' ? cur.views + 1 : cur.views,
          downloads: eventType === 'doc_download' ? cur.downloads + 1 : cur.downloads,
        },
      };
    });
  };

  const handleShareDoc = async (doc: OfficialDocument) => {
    const shareUrl = doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL;
    const shareData = {
      title: doc.title,
      text: `[Văn bản MTTQ Phường Bình Tiên] ${doc.code ? doc.code + ': ' : ''}${doc.title} (Ban hành: ${formatDocDate(doc.issueDate)}).\nTrích yếu: ${doc.summary}`,
      url: shareUrl,
    };

    if (
      typeof navigator !== 'undefined' &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare(shareData)
    ) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(
          `${doc.title}${doc.code ? ' (' + doc.code + ')' : ''}\nNgày ban hành: ${formatDocDate(doc.issueDate)}\nTrích yếu: ${doc.summary}\nLiên kết: ${shareUrl}`
        );
      }
      onShowToast('Đã sao chép liên kết văn bản!');
    } catch {
      onShowToast('Đã sao chép liên kết văn bản!');
    }
  };

  const handleToggleDocAdminMode = async () => {
    if (isDocAdminMode) {
      await clearAdminSession();
      setIsDocAdminMode(false);
      onShowToast('Đã đăng xuất chế độ Quản trị Văn bản.');
      return;
    }
    if (checkIsAdmin()) {
      setIsDocAdminMode(true);
      onShowToast('Đã bật chế độ Quản trị Văn bản (Thêm / Di chuyển / Tạo & Đổi tên thư mục / Sửa / Xóa).');
    } else {
      setIsDocAuthOpen(true);
    }
  };

  // --- QUẢN TRỊ 1: TẠO DANH MỤC THƯ MỤC MỚI (KHÓA ADMIN + TRIM + CHẶN TRÙNG) ---
  const handleCreateCategory = (rawName: string) => {
    if (!checkIsAdmin()) {
      setIsCreateCategoryOpen(false);
      setIsDocAuthOpen(true);
      onShowToast('Bạn cần đăng nhập quyền Quản trị viên để tạo danh mục mới!');
      return;
    }
    const trimmed = rawName.trim();
    if (!trimmed) return;
    if (hasDuplicateCategoryName(trimmed, existingCategoryNames)) {
      onShowToast(`Danh mục "${trimmed}" đã tồn tại!`);
      return;
    }
    const next = [...customCategories, trimmed];
    setCustomCategories(next);
    persistCustomCategories(next);
    setIsCreateCategoryOpen(false);
    onShowToast(`Đã tạo thư mục mới "${trimmed}"!`);
  };

  // --- QUẢN TRỊ 2: DI CHUYỂN VĂN BẢN SANG DANH MỤC KHÁC HOẶC TẠO MỚI (KHÓA ADMIN + TRIM + CHẶN TRÙNG) ---
  const handleConfirmMoveDocument = async (
    doc: OfficialDocument,
    rawTargetCategory: string,
    isNewCategory: boolean
  ) => {
    if (!checkIsAdmin()) {
      setMovingDoc(null);
      setIsDocAuthOpen(true);
      onShowToast('Bạn cần đăng nhập quyền Quản trị viên để di chuyển văn bản!');
      return;
    }

    const trimmedTarget = rawTargetCategory.trim();
    if (!trimmedTarget) return;

    if (isNewCategory && hasDuplicateCategoryName(trimmedTarget, existingCategoryNames)) {
      onShowToast(`Danh mục "${trimmedTarget}" đã tồn tại!`);
      return;
    }

    setIsMovingDoc(true);
    try {
      const res = await updateDocument(doc.id, {
        title: doc.title,
        code: doc.code,
        issueDate: doc.issueDate,
        agency: doc.agency,
        summary: doc.summary,
        category: trimmedTarget,
        driveUrl: doc.driveUrl,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        isNew: doc.isNew,
      });
      onDocumentsChange((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...(res.data || d), category: trimmedTarget } : d))
      );

      if (isNewCategory) {
        const nextCustom = Array.from(new Set([...customCategories, trimmedTarget]));
        setCustomCategories(nextCustom);
        persistCustomCategories(nextCustom);
      }

      setMovingDoc(null);
      onShowToast(`Đã chuyển văn bản sang thư mục "${trimmedTarget}"!`);
    } catch (err: any) {
      onShowToast('Lỗi khi di chuyển văn bản: ' + (err?.message || 'Vui lòng thử lại'));
    } finally {
      setIsMovingDoc(false);
    }
  };

  // --- QUẢN TRỊ 3: ĐỔI TÊN THƯ MỤC ĐỒNG LOẠT TRÊN SUPABASE (KHÓA ADMIN + TRIM + CHẶN TRÙNG) ---
  const handleConfirmRenameCategory = async (oldCategory: string, rawNewCategory: string) => {
    if (!checkIsAdmin()) {
      setRenamingCategory(null);
      setIsDocAuthOpen(true);
      onShowToast('Bạn cần đăng nhập quyền Quản trị viên để đổi tên thư mục!');
      return;
    }

    const trimmedNew = rawNewCategory.trim();
    if (!trimmedNew) return;
    if (hasDuplicateCategoryName(trimmedNew, existingCategoryNames, oldCategory)) {
      onShowToast(`Danh mục "${trimmedNew}" đã tồn tại!`);
      return;
    }

    setIsRenamingCategory(true);
    try {
      const oldKey = oldCategory.trim().toLowerCase();
      const docsToUpdate = documents.filter(
        (d) => (d.category || 'Chưa phân loại').trim().toLowerCase() === oldKey
      );

      await Promise.all(
        docsToUpdate.map((d) =>
          updateDocument(d.id, {
            title: d.title,
            code: d.code,
            issueDate: d.issueDate,
            agency: d.agency,
            summary: d.summary,
            category: trimmedNew,
            driveUrl: d.driveUrl,
            fileName: d.fileName,
            fileSize: d.fileSize,
            isNew: d.isNew,
          })
        )
      );

      onDocumentsChange((prev) =>
        prev.map((d) =>
          (d.category || 'Chưa phân loại').trim().toLowerCase() === oldKey
            ? { ...d, category: trimmedNew }
            : d
        )
      );

      const nextCustom = customCategories.map((c) =>
        c.trim().toLowerCase() === oldKey ? trimmedNew : c
      );
      setCustomCategories(nextCustom);
      persistCustomCategories(nextCustom);

      if (selectedFolder && selectedFolder.trim().toLowerCase() === oldKey) {
        setSelectedFolder(trimmedNew);
      }

      setRenamingCategory(null);
      onShowToast(
        `Đã đổi tên thư mục "${oldCategory}" → "${trimmedNew}" (${docsToUpdate.length} văn bản)!`
      );
    } catch (err: any) {
      onShowToast('Lỗi khi đổi tên thư mục: ' + (err?.message || 'Vui lòng thử lại'));
    } finally {
      setIsRenamingCategory(false);
    }
  };

  const handleOpenAddDoc = () => {
    if (!checkIsAdmin()) {
      setIsDocAuthOpen(true);
      return;
    }
    setIsDocAdminMode(true);
    setEditingDocId(null);
    setSelectedDocFile(null);
    setParseDocProgress(null);
    setParseDocMethod(null);
    setNewDocForm(createDefaultDocForm(selectedFolder || formCategoryOptions[0] || 'Kế hoạch'));
    setIsAddDocModalOpen(true);
  };

  const handleOpenEditDoc = (doc: OfficialDocument) => {
    if (!checkIsAdmin()) {
      setIsDocAuthOpen(true);
      return;
    }
    setEditingDocId(doc.id);
    setSelectedDocFile(null);
    setParseDocProgress(null);
    setParseDocMethod(null);
    const inOptions = formCategoryOptions.some(
      (c) => c.trim().toLowerCase() === (doc.category || '').trim().toLowerCase()
    );
    setNewDocForm({
      title: doc.title || '',
      code: doc.code || '',
      issueDate: toHtmlDateValue(doc.issueDate || ''),
      agency: doc.agency || 'Ban Thường trực UB.MTTQ VN Phường Bình Tiên',
      category: inOptions ? doc.category : formCategoryOptions[0] || 'Kế hoạch',
      customCategory: inOptions ? '' : doc.category || '',
      isCustomCategory: !inOptions && Boolean(doc.category),
      driveUrl: doc.driveUrl || '',
      summary: doc.summary || '',
      isNew: Boolean(doc.isNew),
    });
    setIsAddDocModalOpen(true);
  };

  const handleSelectDocFile = async (file: File | null) => {
    if (!file) {
      setSelectedDocFile(null);
      setParseDocProgress(null);
      setParseDocMethod(null);
      return;
    }

    setSelectedDocFile(file);
    setIsParsingDocFile(true);
    setParseDocMethod(null);
    setParseDocProgress({ status: 'Đang chuẩn bị đọc văn bản...', percent: 10 });

    try {
      const parsed = await parseUploadedDocumentLocal(file, (status, percent) => {
        setParseDocProgress({ status, percent: percent ?? 50 });
      });

      const methodLabels: Record<string, string> = {
        DOCX: 'Word (.docx)',
        PDF_TEXT: 'PDF văn bản',
        PDF_OCR: 'PDF scan (OCR tiếng Việt)',
        IMAGE_OCR: 'Ảnh chụp (OCR tiếng Việt)',
        TEXT: 'Văn bản thuần',
      };
      setParseDocMethod(methodLabels[parsed.method] || parsed.method);

      setNewDocForm((prev) => ({
        ...prev,
        title: parsed.title || prev.title,
        code: parsed.code || prev.code,
        issueDate: toHtmlDateValue(parsed.issueDate),
        agency: parsed.agency || prev.agency,
        summary: parsed.summary || prev.summary,
      }));

      onShowToast(`Đã tự động điền thông tin từ file "${file.name}"! (Hãy kiểm tra danh mục thư mục trước khi lưu)`);
    } catch (err: any) {
      console.warn('[DocumentLibraryPanel] Lỗi đọc file tự động:', err);
      onShowToast('Không đọc tự động được file này — bạn vẫn có thể nhập tay và lưu file gốc.');
    } finally {
      setIsParsingDocFile(false);
    }
  };

  const handleSaveNewDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIsAdmin()) {
      setIsAddDocModalOpen(false);
      setIsDocAuthOpen(true);
      return;
    }
    if (!newDocForm.title.trim()) {
      onShowToast('Vui lòng nhập tiêu đề văn bản!');
      return;
    }
    if (!newDocForm.summary.trim()) {
      onShowToast('Vui lòng nhập tóm tắt trích yếu văn bản!');
      return;
    }

    let finalCategory = newDocForm.isCustomCategory
      ? newDocForm.customCategory.trim()
      : newDocForm.category.trim();

    if (!finalCategory) {
      onShowToast('Vui lòng chọn hoặc nhập tên danh mục văn bản!');
      return;
    }

    // Chặn trùng tên không phân biệt hoa/thường khi nhập danh mục mới trong form
    if (
      newDocForm.isCustomCategory &&
      hasDuplicateCategoryName(finalCategory, existingCategoryNames)
    ) {
      const matched = existingCategoryNames.find(
        (c) => c.trim().toLowerCase() === finalCategory.toLowerCase()
      );
      if (matched) finalCategory = matched;
    }

    setIsSavingDoc(true);
    try {
      let finalFileUrl = newDocForm.driveUrl.trim();
      let uploadedFileName: string | undefined;
      let uploadedFileSize: number | undefined;

      if (selectedDocFile) {
        if (selectedDocFile.size <= MAX_STORAGE_FILE_BYTES) {
          const uploadRes = await uploadDocumentToStorage(selectedDocFile);
          if (uploadRes.success && uploadRes.publicUrl) {
            finalFileUrl = uploadRes.publicUrl;
            uploadedFileName = selectedDocFile.name;
            uploadedFileSize = selectedDocFile.size;
          } else {
            onShowToast(uploadRes.message);
          }
        } else {
          onShowToast(
            'File > 15 MB chưa upload lên Supabase Storage — hãy dán link Google Drive cho file nặng.'
          );
        }
      }

      if (editingDocId) {
        const res = await updateDocument(editingDocId, {
          title: newDocForm.title,
          code: newDocForm.code || `VB-${new Date().getFullYear()}`,
          issueDate: newDocForm.issueDate,
          agency: newDocForm.agency,
          category: finalCategory,
          driveUrl: finalFileUrl || undefined,
          fileName: uploadedFileName,
          fileSize: uploadedFileSize,
          summary: newDocForm.summary,
          isNew: newDocForm.isNew,
        });
        if (res.data) {
          onDocumentsChange((prev) => prev.map((d) => (d.id === editingDocId ? res.data! : d)));
        }
        setEditingDocId(null);
        setIsAddDocModalOpen(false);
        setSelectedDocFile(null);
        setParseDocProgress(null);
        setParseDocMethod(null);
        onShowToast(
          uploadedFileName
            ? `Đã cập nhật & thay thế file "${uploadedFileName}" thành công!`
            : res.message || 'Đã cập nhật văn bản thành công!'
        );
      } else {
        const res = await saveDocument({
          title: newDocForm.title,
          code: newDocForm.code || `VB-${new Date().getFullYear()}`,
          issueDate: newDocForm.issueDate,
          agency: newDocForm.agency,
          category: finalCategory,
          driveUrl: finalFileUrl || OFFICIAL_DRIVE_FOLDER_URL,
          fileName: uploadedFileName,
          fileSize: uploadedFileSize,
          summary: newDocForm.summary,
          isNew: newDocForm.isNew,
        });

        if (res.data) {
          onDocumentsChange((prev) => [res.data!, ...prev.filter((d) => d.id !== res.data!.id)]);
        }
        setIsAddDocModalOpen(false);
        setSelectedDocFile(null);
        setParseDocProgress(null);
        setParseDocMethod(null);
        setNewDocForm(createDefaultDocForm(finalCategory));
        onShowToast(
          uploadedFileName
            ? `Đã lưu văn bản & tải file "${uploadedFileName}" lên Supabase Storage!`
            : res.message || 'Đã lưu và công bố văn bản thành công!'
        );
      }
    } catch (err: any) {
      onShowToast('Lỗi khi lưu văn bản: ' + (err.message || 'Vui lòng thử lại'));
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleToggleDocNew = async (doc: OfficialDocument) => {
    if (!checkIsAdmin()) {
      setIsDocAuthOpen(true);
      return;
    }
    const nextIsNew = !doc.isNew;
    onDocumentsChange((prev) =>
      prev.map((d) => (d.id === doc.id ? { ...d, isNew: nextIsNew } : d))
    );
    const res = await updateDocumentNewStatus(doc.id, nextIsNew);
    onShowToast(res.message);
  };

  const handleDeleteDoc = async (docId: string, docTitle: string) => {
    if (!checkIsAdmin()) {
      setIsDocAuthOpen(true);
      return;
    }
    if (window.confirm(`Bạn có chắc chắn muốn xóa văn bản "${docTitle}"?`)) {
      const res = await deleteDocument(docId);
      onDocumentsChange((prev) => prev.filter((d) => d.id !== docId));
      if (expandedDocId === docId) setExpandedDocId(null);
      onShowToast(res.message || 'Đã xóa văn bản thành công!');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden animate-in fade-in duration-300">
      {/* 1. THANH TÌM KIẾM TRÒN GỌN + NÚT QUẢN TRỊ */}
      <div className="p-3.5 sm:p-4 space-y-3 border-b border-slate-100">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px] bg-slate-100 rounded-full border border-slate-200/80 focus-within:bg-white focus-within:ring-2 focus-within:ring-red-700/30 focus-within:border-red-700 transition-all">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <Search className="w-4 h-4 text-slate-500" />
            </div>
            <input
              type="text"
              value={docSearchQuery}
              onChange={(e) => setDocSearchQuery(e.target.value)}
              placeholder="Tìm kiếm tiêu đề, số hiệu, cơ quan..."
              className="w-full pl-10 pr-9 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none bg-transparent"
            />
            {docSearchQuery && (
              <button
                type="button"
                onClick={() => setDocSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Xóa tìm kiếm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={OFFICIAL_DRIVE_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-9 h-9 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
              title="Mở Thư mục Google Drive gốc"
            >
              <FolderOpen className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={handleToggleDocAdminMode}
              className={`px-3.5 h-9 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0 border ${
                isEffectiveAdmin
                  ? 'bg-slate-800 hover:bg-slate-900 text-amber-300 border-slate-700'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
              title={
                isEffectiveAdmin
                  ? 'Thoát chế độ Quản trị Văn bản'
                  : 'Quản trị viên đăng nhập để Thêm / Di chuyển / Tạo & Đổi tên thư mục / Xóa'
              }
            >
              {isEffectiveAdmin ? (
                <LogOut className="w-3.5 h-3.5" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-red-700" />
              )}
              <span>{isEffectiveAdmin ? 'Thoát QT' : 'Quản trị'}</span>
            </button>
          </div>
        </div>

        {/* Thanh Tab trượt ngang kiểu Thư viện số (gạch chân đỏ dưới tab đang chọn) */}
        <div className="flex items-center gap-5 border-b border-slate-200 -mx-3.5 sm:-mx-4 px-3.5 sm:px-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setLibraryTab('SHELF');
              setSelectedFolder(null);
            }}
            className={`pb-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              libraryTab === 'SHELF' && !isSearching
                ? 'border-red-700 text-red-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Thư mục ({folderEntries.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setLibraryTab('NEW');
              setSelectedFolder(null);
            }}
            className={`pb-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors flex items-center gap-1 cursor-pointer ${
              libraryTab === 'NEW' && !isSearching
                ? 'border-red-700 text-red-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-rose-500" />
            <span>MỚI ({newDocsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLibraryTab('ALL');
              setSelectedFolder(null);
            }}
            className={`pb-2.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              libraryTab === 'ALL' && !isSearching
                ? 'border-red-700 text-red-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Tất cả tài liệu ({documents.length})
          </button>
        </div>

        {/* Thanh công cụ riêng chỉ hiện khi Quản trị viên đã xác thực */}
        {isEffectiveAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Quản trị Thư viện số: Thêm, Di chuyển, Tạo &amp; Đổi tên thư mục, Xóa</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setIsCreateCategoryOpen(true)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Tạo danh mục mới</span>
              </button>
              <button
                type="button"
                onClick={onOpenDocumentAnalytics}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Thống kê Xem / Tải</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAddDoc}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 shadow-2xs active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm văn bản mới</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. NỘI DUNG CHÍNH: KỆ THƯ MỤC (CẤP 1) HOẶC DANH SÁCH VĂN BẢN (CẤP 2) */}
      <div className="p-3.5 sm:p-4 space-y-3">
        {isFetchingDocs && documents.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <RefreshCw className="w-5 h-5 text-red-700 animate-spin mx-auto" />
            <p className="text-xs text-slate-600 font-semibold">
              Đang tải thư viện văn bản từ Supabase...
            </p>
          </div>
        ) : showShelfView ? (
          /* CẤP 1: KỆ THƯ MỤC KIỂU THƯ VIỆN SỐ (THẺ KEM NHẠT + ICON SÁCH ĐỎ + SỐ TÀI LIỆU) */
          folderEntries.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Thư viện văn bản hiện đang trống</p>
              {isEffectiveAdmin && (
                <button
                  type="button"
                  onClick={handleOpenAddDoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm văn bản mới</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {folderEntries.map((folder) => (
                <div
                  key={folder.name}
                  onClick={() => setSelectedFolder(folder.name)}
                  className="flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-amber-50/45 hover:bg-amber-50/90 border border-amber-200/80 hover:border-amber-400 transition-all cursor-pointer group shadow-2xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200/70 text-red-700 flex items-center justify-center shrink-0">
                      <Library className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-red-900 transition-colors leading-snug">
                          {folder.name}
                        </h4>
                        {folder.newCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black uppercase">
                            {folder.newCount} mới
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        {folder.count} tài liệu
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEffectiveAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingCategory(folder.name);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-2xs"
                        title="Đổi tên thư mục này"
                      >
                        <Pencil className="w-3 h-3" />
                        <span className="hidden sm:inline">Đổi tên</span>
                      </button>
                    )}
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-red-700 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          /* CẤP 2: DANH SÁCH VĂN BẢN TRONG THƯ MỤC / KẾT QUẢ TÌM KIẾM / TAB MỚI / TẤT CẢ */
          <div className="space-y-3">
            {/* Thanh tiêu đề thư mục đang mở + nút quay lại kệ + lọc Năm / Sắp xếp */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 flex-wrap">
                {selectedFolder && !isSearching && (
                  <button
                    type="button"
                    onClick={() => setSelectedFolder(null)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-xs font-bold cursor-pointer"
                  >
                    <span>←</span>
                    <span>Kệ thư viện</span>
                  </button>
                )}
                <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {isSearching
                    ? `Kết quả tìm kiếm (${filteredDocs.length})`
                    : selectedFolder
                    ? `${selectedFolder} (${filteredDocs.length} tài liệu)`
                    : libraryTab === 'NEW'
                    ? `Văn bản MỚI (${filteredDocs.length})`
                    : `Tất cả tài liệu (${filteredDocs.length})`}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={selectedDocYear}
                  onChange={(e) => setSelectedDocYear(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="ALL">Tất cả năm</option>
                  {availableDocYears.map((yr) => (
                    <option key={yr} value={yr}>
                      Năm {yr}
                    </option>
                  ))}
                </select>

                <select
                  value={docSortOrder}
                  onChange={(e) => setDocSortOrder(e.target.value as 'NEWEST' | 'OLDEST')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="NEWEST">Mới nhất trước</option>
                  <option value="OLDEST">Cũ nhất trước</option>
                </select>
              </div>
            </div>

            {filteredDocs.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-xs sm:text-sm text-slate-500 font-semibold">
                  Chưa có văn bản nào trong mục này.
                </p>
                {selectedFolder && isEffectiveAdmin && (
                  <button
                    type="button"
                    onClick={handleOpenAddDoc}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm văn bản vào thư mục này</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {displayedDocs.map((doc) => {
                  const isNew = Boolean(doc.isNew);
                  const isExpanded = expandedDocId === doc.id;
                  const formattedDate = formatDocDate(doc.issueDate);

                  return (
                    <div
                      key={doc.id}
                      className={`bg-white rounded-xl border transition-all duration-200 overflow-hidden ${
                        isExpanded
                          ? 'border-emerald-300 shadow-sm ring-1 ring-emerald-100'
                          : 'border-slate-200/90 shadow-2xs hover:border-slate-300'
                      }`}
                    >
                      <div
                        onClick={() =>
                          setExpandedDocId((prev) => (prev === doc.id ? null : doc.id))
                        }
                        className="p-3 sm:p-3.5 cursor-pointer hover:bg-slate-50/60 transition-colors select-none"
                      >
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                          {isNew && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide bg-gradient-to-r from-orange-400 via-rose-400 to-pink-500 text-white shadow-xs animate-pulse ring-2 ring-rose-200 mr-2 align-middle"
                              title="Văn bản mới phát hành"
                            >
                              <Zap className="w-3 h-3 fill-current text-amber-100" />
                              <span>MỚI</span>
                            </span>
                          )}
                          <span>{doc.title}</span>
                        </h4>

                        <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-500 mt-1.5">
                          <span className="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded">
                            {doc.category}
                          </span>
                          <span>•</span>
                          <span>Ngày ban hành: {formattedDate}</span>
                          {doc.code && (
                            <>
                              <span>•</span>
                              <span className="font-mono text-slate-600">{doc.code}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="px-3.5 pb-3.5 pt-1.5 sm:px-4 sm:pb-4 border-t border-slate-100 bg-slate-50/50 space-y-3 animate-in fade-in duration-200"
                        >
                          {doc.agency && (
                            <div className="text-[11px] text-slate-600 flex items-center gap-1.5 pt-0.5">
                              <span className="font-semibold text-slate-700">
                                Cơ quan ban hành:
                              </span>
                              <span>{doc.agency}</span>
                            </div>
                          )}

                          {doc.summary && (
                            <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-100/90 text-xs text-slate-700 leading-relaxed">
                              <p className="font-bold text-emerald-950 text-[11px] uppercase tracking-wider mb-1">
                                Trích yếu nội dung:
                              </p>
                              <p>{doc.summary}</p>
                            </div>
                          )}

                          {doc.highlights && doc.highlights.length > 0 && (
                            <div className="space-y-1">
                              {doc.highlights.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-start gap-1.5 text-xs text-slate-700 bg-white p-2 rounded-lg border border-slate-100"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{item}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Lượt xem & lượt tải của văn bản */}
                          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <Eye className="w-3.5 h-3.5" />
                              {docStatsMap[doc.id]?.views || 0} lượt xem
                            </span>
                            <span className="inline-flex items-center gap-1 text-blue-700">
                              <Download className="w-3.5 h-3.5" />
                              {docStatsMap[doc.id]?.downloads || 0} lượt tải
                            </span>
                          </div>

                          {/* 3 NÚT HÀNH ĐỘNG: 'Xem', 'Tải về', 'Chia sẻ' + NÚT QUẢN TRỊ */}
                          <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-1 flex-wrap sm:flex-nowrap">
                              <a
                                href={doc.driveUrl || OFFICIAL_DRIVE_FOLDER_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => handleTrackDocAction(doc, 'doc_view')}
                                className="flex-1 sm:flex-initial py-2 px-3 bg-emerald-700 hover:bg-emerald-800 active:scale-95 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                                title="Mở xem trực tuyến"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Xem</span>
                                <ExternalLink className="w-3 h-3 opacity-70 ml-0.5" />
                              </a>

                              <a
                                href={
                                  getGoogleDriveDownloadUrl(doc.driveUrl) ||
                                  doc.driveUrl ||
                                  OFFICIAL_DRIVE_FOLDER_URL
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => handleTrackDocAction(doc, 'doc_download')}
                                className="flex-1 sm:flex-initial py-2 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 active:scale-95 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap"
                                title="Tải văn bản về máy"
                              >
                                <Download className="w-3.5 h-3.5 text-emerald-700" />
                                <span>Tải về</span>
                              </a>

                              <button
                                type="button"
                                onClick={() => handleShareDoc(doc)}
                                className="flex-1 sm:flex-initial py-2 px-3 bg-white hover:bg-slate-100 active:scale-95 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-slate-200 cursor-pointer shadow-2xs whitespace-nowrap"
                                title="Chia sẻ qua Zalo, Facebook, tin nhắn hoặc sao chép liên kết"
                              >
                                <Share2 className="w-3.5 h-3.5 text-slate-600" />
                                <span>Chia sẻ</span>
                              </button>
                            </div>

                            {isEffectiveAdmin && (
                              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setMovingDoc(doc)}
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer border bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300"
                                  title="Di chuyển văn bản này sang danh mục khác hoặc tạo danh mục mới"
                                >
                                  <FolderInput className="w-3 h-3" />
                                  <span>Di chuyển</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditDoc(doc)}
                                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer border bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                                  title="Sửa thông tin hoặc tải file mới thay thế"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Sửa / Thay thế</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleDocNew(doc)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                                    doc.isNew
                                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  }`}
                                  title={
                                    doc.isNew
                                      ? 'Tắt chữ nổi MỚI của văn bản này'
                                      : 'Gắn lại chữ nổi MỚI cho văn bản này'
                                  }
                                >
                                  <Zap className="w-3 h-3" />
                                  <span>{doc.isNew ? 'Tắt MỚI' : 'Gắn MỚI'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDoc(doc.id, doc.title)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                                  title="Xóa văn bản này"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {remainingDocsCount > 0 && (
                  <div className="pt-2 pb-1 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleDocCount((prev) => prev + 10)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 hover:text-emerald-900 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/80 rounded-full transition-all active:scale-95 cursor-pointer shadow-2xs"
                    >
                      <span>Xem thêm (còn {remainingDocsCount} văn bản)</span>
                      <span className="text-xs">↓</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Thêm / Sửa / Thay thế văn bản */}
      <DocumentFormModal
        isOpen={isAddDocModalOpen && checkIsAdmin()}
        editingDocId={editingDocId}
        form={newDocForm}
        formCategoryOptions={formCategoryOptions}
        selectedDocFile={selectedDocFile}
        isParsingDocFile={isParsingDocFile}
        parseDocProgress={parseDocProgress}
        parseDocMethod={parseDocMethod}
        isSavingDoc={isSavingDoc}
        onChangeForm={setNewDocForm}
        onSelectFile={handleSelectDocFile}
        onSubmit={handleSaveNewDoc}
        onClose={() => setIsAddDocModalOpen(false)}
      />

      {/* Modal Di chuyển văn bản sang danh mục khác / tạo mới (Khóa Admin) */}
      <MoveDocumentModal
        isOpen={Boolean(movingDoc) && isEffectiveAdmin}
        doc={movingDoc}
        existingCategories={existingCategoryNames}
        isSubmitting={isMovingDoc}
        onConfirmMove={handleConfirmMoveDocument}
        onClose={() => setMovingDoc(null)}
      />

      {/* Modal Tạo danh mục thư mục mới (Khóa Admin) */}
      <CreateCategoryModal
        isOpen={isCreateCategoryOpen && isEffectiveAdmin}
        existingCategories={existingCategoryNames}
        onConfirmCreate={handleCreateCategory}
        onClose={() => setIsCreateCategoryOpen(false)}
      />

      {/* Modal Đổi tên thư mục (Khóa Admin) */}
      <RenameCategoryModal
        isOpen={Boolean(renamingCategory) && isEffectiveAdmin}
        oldCategory={renamingCategory}
        docCount={
          renamingCategory
            ? documents.filter(
                (d) =>
                  (d.category || 'Chưa phân loại').trim().toLowerCase() ===
                  renamingCategory.trim().toLowerCase()
              ).length
            : 0
        }
        existingCategories={existingCategoryNames}
        isSubmitting={isRenamingCategory}
        onConfirmRename={handleConfirmRenameCategory}
        onClose={() => setRenamingCategory(null)}
      />

      {/* Modal Xác thực Quản trị Văn bản dùng chung */}
      <AdminAuthGuardModal
        isOpen={isDocAuthOpen}
        onClose={() => setIsDocAuthOpen(false)}
        onSuccess={() => {
          setIsDocAuthOpen(false);
          setIsDocAdminMode(true);
          onShowToast(
            'Đã bật chế độ Quản trị Văn bản (Thêm / Di chuyển / Tạo & Đổi tên thư mục / Xóa).'
          );
        }}
        title="Xác thực Quản trị Văn bản"
      />
    </div>
  );
};
