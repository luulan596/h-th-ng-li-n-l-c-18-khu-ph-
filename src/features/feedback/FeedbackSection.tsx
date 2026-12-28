/**
 * ==============================================================================
 * MODULE HỘP THƯ GÓP Ý - GIAO DIỆN CHÍNH (FEEDBACK SECTION)
 * ==============================================================================
 * Tách riêng hoàn toàn từ DemocraticMailboxView.tsx sang kiến trúc Modular.
 * Giữ nguyên 100% giao diện, class CSS, mã QR, nút GỬI Ý KIẾN NGAY,
 * Tải ảnh QR, Chia sẻ hộp thư và 2 modal con.
 */

import React, { useState, useEffect } from 'react';
import { Star, QrCode, ExternalLink, ShieldCheck, Heart, Download, Share2 } from 'lucide-react';
import { CitizenFeedback } from '../../types';
import {
  DEFAULT_MAILBOX_FORM_DATA,
  MAILBOX_QR_IMAGE_URL,
  MailboxFormData,
} from './feedbackData';
import {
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
import { MailboxSubmissionModal } from './MailboxSubmissionModal';
import { MailboxConfigModal } from './MailboxConfigModal';

export interface FeedbackSectionProps {
  onBackToList?: () => void;
}

export const FeedbackSection: React.FC<FeedbackSectionProps> = () => {
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [feedbackUrl, setFeedbackUrl] = useState<string>(() => loadSavedFeedbackUrl());
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);

  // Stored feedbacks list
  const [feedbackList, setFeedbackList] = useState<CitizenFeedback[]>(() =>
    loadSavedMailboxFeedbacks()
  );

  useEffect(() => {
    persistMailboxFeedbacks(feedbackList);
  }, [feedbackList]);

  // Form inputs state
  const [formData, setFormData] = useState<MailboxFormData>({ ...DEFAULT_MAILBOX_FORM_DATA });
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Generate QR Code image
  useEffect(() => {
    const targetUrl = feedbackUrl || window.location.href;
    generateMailboxQrDataUrl(targetUrl)
      .then((url) => setQrCodeDataUrl(url))
      .catch((err) => console.error('Error generating QR code:', err));
  }, [feedbackUrl]);

  // Handle Form Submission
  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    const newFeedback = buildCitizenFeedbackRecord(formData);
    if (!newFeedback) return;

    setFeedbackList((prev) => [newFeedback, ...prev]);
    setSubmitSuccess(true);
    setTimeout(() => {
      setSubmitSuccess(false);
      setIsFormOpen(false);
      setFormData({ ...DEFAULT_MAILBOX_FORM_DATA });
    }, 1800);
  };

  return (
    <div className="max-w-3xl mx-auto pb-12 animate-fade-in">
      {/* MAIN REPLICATED CARD */}
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl overflow-hidden border border-slate-200/80 transition-all">
        {/* 1. Header Banner with rich red-crimson gradient */}
        <div className="bg-gradient-to-b from-[#7a0606] via-[#8c1010] to-[#ab1717] px-4 py-8 sm:py-10 text-center text-white relative overflow-hidden shadow-inner">
          {/* Subtle light glow overlay */}
          <div className="absolute inset-0 bg-radial-gradient from-amber-400/10 via-transparent to-transparent pointer-events-none"></div>

          {/* Badge: Ngôi sao vàng 5 cánh trên nền đỏ: ★ PHƯỜNG BÌNH TIÊN */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-amber-400/70 bg-red-900/90 text-amber-200 text-xs font-bold uppercase tracking-widest mb-3 backdrop-blur-xs shadow-md">
            <span className="w-4 h-4 rounded-full bg-red-600 border border-amber-300 flex items-center justify-center shadow-xs shrink-0">
              <Star className="w-2.5 h-2.5 text-amber-300 fill-amber-300" />
            </span>
            <span>PHƯỜNG BÌNH TIÊN</span>
          </div>

          {/* Main Bold Yellow Title: HỘP THƯ DÂN CHỦ CƠ SỞ (single line) */}
          <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold tracking-tight sm:tracking-wide text-[#fde047] uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] font-sans whitespace-nowrap overflow-hidden">
            HỘP THƯ DÂN CHỦ CƠ SỞ
          </h2>

          {/* Slogan: “Lắng nghe ý kiến Nhân dân – Cùng xây dựng Phường Bình Tiên” */}
          <p className="text-white/95 italic text-xs sm:text-sm font-medium mt-2 max-w-lg mx-auto tracking-wide">
            “Lắng nghe ý kiến Nhân dân – Cùng xây dựng Phường Bình Tiên”
          </p>
        </div>

        {/* 2. Body Content Container */}
        <div className="p-5 sm:p-8 space-y-6 sm:space-y-8">
          {/* Quote Callout Box */}
          <div className="border-l-4 border-[#b91c1c] bg-slate-50/90 rounded-r-xl p-4 text-slate-700 text-xs sm:text-[13.5px] leading-relaxed font-medium">
            “Ý kiến của Nhân dân là nguồn thông tin quan trọng góp phần nâng cao hiệu quả thực hiện
            dân chủ ở cơ sở và xây dựng địa phương ngày càng tốt hơn.”
          </div>

          {/* Central QR Code Card */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative p-5 sm:p-7 bg-white rounded-2xl border-2 border-red-100/90 shadow-xs flex items-center justify-center group">
              <img
                src={MAILBOX_QR_IMAGE_URL}
                alt="Mã QR Hộp thư dân chủ cơ sở"
                className="w-52 h-52 sm:w-60 sm:h-60 object-contain rounded-lg"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* QR Hint Pill Badge */}
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-50 text-[#b91c1c] border border-red-200/80 text-xs font-bold shadow-2xs">
              <QrCode className="w-3.5 h-3.5" />
              <span>Quét mã QR để gửi ý kiến góp ý</span>
            </div>
          </div>

          {/* Primary Action Button: GỬI Ý KIẾN NGAY */}
          <div className="flex flex-col items-center justify-center pt-1">
            <button
              onClick={() => window.open(feedbackUrl, '_blank', 'noopener,noreferrer')}
              className="w-full sm:w-80 py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#a30d0d] via-[#b91c1c] to-[#c2410c] hover:from-[#880808] hover:to-[#9a3412] text-white font-black text-sm sm:text-base uppercase tracking-wider shadow-md hover:shadow-lg flex items-center justify-center gap-2 transition-all active:scale-98"
            >
              <span>GỬI Ý KIẾN NGAY</span>
              <ExternalLink className="w-4 h-4 stroke-[2.5]" />
            </button>

            {/* Quick utility tools */}
            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={() => downloadMailboxQrImage(qrCodeDataUrl)}
                className="text-[11px] font-semibold text-slate-500 hover:text-red-700 flex items-center gap-1 transition-colors"
                title="Tải ảnh mã QR về máy để in ấn hoặc dán tại khu phố"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải ảnh QR</span>
              </button>
              <span className="text-slate-300">•</span>
              <button
                onClick={() => shareMailboxLink(feedbackUrl)}
                className="text-[11px] font-semibold text-slate-500 hover:text-red-700 flex items-center gap-1 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Chia sẻ hộp thư</span>
              </button>
            </div>
          </div>

          {/* Bottom Security & Availability Footer */}
          <div className="border-t border-slate-100 pt-4 mt-6">
            <div className="flex items-center justify-center gap-6 text-xs font-semibold text-slate-600">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Bảo mật thông tin</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-red-600 fill-red-600" />
                <span>Tiếp nhận 24/7</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FEEDBACK SUBMISSION MODAL */}
      <MailboxSubmissionModal
        isOpen={isFormOpen}
        submitSuccess={submitSuccess}
        formData={formData}
        onChangeFormData={setFormData}
        onSubmit={handleSubmitFeedback}
        onClose={() => setIsFormOpen(false)}
      />

      {/* CONFIG MODAL (FOR QR URL) */}
      <MailboxConfigModal
        isOpen={isConfigOpen}
        feedbackUrl={feedbackUrl}
        onChangeUrl={setFeedbackUrl}
        onResetDefault={() => setFeedbackUrl(resetCustomFeedbackUrl())}
        onSave={() => {
          saveCustomFeedbackUrl(feedbackUrl);
          setIsConfigOpen(false);
        }}
        onClose={() => setIsConfigOpen(false)}
      />
    </div>
  );
};
