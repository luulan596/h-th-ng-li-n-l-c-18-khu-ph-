import React, { useState, useEffect, useRef } from 'react';
import { Lock, X, Eye, EyeOff, ShieldCheck, AlertCircle, Mail, Loader2 } from 'lucide-react';
import { supabase } from '../services/supabaseClient';

// ==============================================================================
// TRẠNG THÁI XÁC THỰC QUẢN TRỊ VIÊN DỰA TRÊN SUPABASE AUTH (JWT THẬT)
// Không lưu mật khẩu cứng trong mã nguồn và không tin vào sessionStorage/F12.
// ==============================================================================

let verifiedAdminActive = false;
let verifiedAdminEmail: string | null = null;
const authListeners = new Set<() => void>();

const notifyAuthListeners = () => {
  authListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  });
};

const clearLegacySessionKeys = () => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem('mt_auth_account');
    sessionStorage.removeItem('mt_is_admin');
  }
};

// Đồng bộ phiên đăng nhập thật ngay khi khởi tạo ứng dụng
if (typeof window !== 'undefined') {
  clearLegacySessionKeys();
  if (supabase) {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        const user = data?.session?.user ?? null;
        verifiedAdminActive = Boolean(user);
        verifiedAdminEmail = user?.email ?? null;
        notifyAuthListeners();
      })
      .catch(() => {
        verifiedAdminActive = false;
        verifiedAdminEmail = null;
      });

    supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      verifiedAdminActive = Boolean(user);
      verifiedAdminEmail = user?.email ?? null;
      if (!user) {
        clearLegacySessionKeys();
      }
      notifyAuthListeners();
    });
  }
}

/**
 * Kiểm tra quyền Quản trị viên từ phiên JWT thật của Supabase Auth.
 */
export const checkIsAdmin = (): boolean => {
  return verifiedAdminActive;
};

/**
 * Lấy email tài khoản Quản trị viên đang đăng nhập (nếu có).
 */
export const getAdminEmail = (): string | null => {
  return verifiedAdminEmail;
};

/**
 * Đăng ký lắng nghe thay đổi trạng thái đăng nhập / đăng xuất Admin toàn ứng dụng.
 */
export const subscribeAdminAuthChange = (listener: () => void): (() => void) => {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
};

/**
 * Đăng xuất phiên Quản trị viên thật trên Supabase Auth.
 */
export const clearAdminSession = async (): Promise<void> => {
  verifiedAdminActive = false;
  verifiedAdminEmail = null;
  clearLegacySessionKeys();
  notifyAuthListeners();
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore signOut errors
    }
  }
};

export interface AdminAuthGuardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  actionType?:
    | 'ADD_PERSONNEL'
    | 'EDIT_PERSONNEL'
    | 'DELETE_PERSONNEL'
    | 'ADD_OTHER_FORCE'
    | 'ADD_RED_SITE'
    | 'RESET_RED_SITES'
    | 'GENERAL';
  title?: string;
}

export const AdminAuthGuardModal: React.FC<AdminAuthGuardModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  actionType = 'GENERAL',
  title = 'Xác thực Quản trị viên',
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setErrorMessage('');
      setShowPassword(false);
      setIsSubmitting(false);
      setTimeout(() => {
        if (emailInputRef.current) {
          emailInputRef.current.focus();
        }
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getDeniedSuffix = (): string => {
    if (actionType === 'ADD_PERSONNEL') return 'Bạn không có quyền thêm cán bộ!';
    if (actionType === 'EDIT_PERSONNEL') return 'Bạn không có quyền sửa thông tin cán bộ!';
    if (actionType === 'DELETE_PERSONNEL') return 'Bạn không có quyền xóa cán bộ!';
    if (actionType === 'ADD_OTHER_FORCE') return 'Bạn không có quyền thêm lực lượng khác!';
    if (actionType === 'ADD_RED_SITE') return 'Bạn không có quyền thêm địa chỉ đỏ!';
    if (actionType === 'RESET_RED_SITES') return 'Bạn không có quyền khôi phục di tích!';
    return 'Bạn không có quyền quản trị!';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ Email và Mật khẩu quản trị.');
      return;
    }

    if (!supabase) {
      setErrorMessage('Chưa kết nối được máy chủ xác thực Supabase. Vui lòng kiểm tra cấu hình.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data?.session?.user) {
        setErrorMessage(`Email hoặc mật khẩu không chính xác. ${getDeniedSuffix()}`);
        return;
      }

      verifiedAdminActive = true;
      verifiedAdminEmail = data.session.user.email ?? cleanEmail;
      notifyAuthListeners();

      setPassword('');
      setErrorMessage('');
      onSuccess();
      onClose();
    } catch {
      setErrorMessage('Không thể kết nối máy chủ xác thực. Vui lòng thử lại sau.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 rounded-xl text-amber-700 border border-amber-200">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Bảo mật Supabase Auth • Mặt trận Phường Bình Tiên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
            title="Đóng hộp thoại"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Prompt Instruction */}
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 text-xs text-amber-950 space-y-1">
          <p className="font-semibold text-slate-900 leading-relaxed">
            Khu vực dành riêng cho Quản trị viên được phân quyền. Vui lòng đăng nhập tài khoản quản trị:
          </p>
          <p className="text-[11px] text-amber-800">
            Phiên đăng nhập được xác thực trực tiếp bởi máy chủ Supabase Auth và đồng bộ trên toàn ứng dụng.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Email Quản trị viên</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={emailInputRef}
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Nhập email tài khoản quản trị..."
                className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all ${
                  errorMessage
                    ? 'border-red-400 focus:ring-2 focus:ring-red-200 bg-red-50/20'
                    : 'border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
                }`}
                autoComplete="email"
                disabled={isSubmitting}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Mật khẩu Quản trị</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Nhập mật khẩu..."
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm pr-10 outline-none transition-all ${
                  errorMessage
                    ? 'border-red-400 focus:ring-2 focus:ring-red-200 bg-red-50/20'
                    : 'border-slate-300 focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
                }`}
                autoComplete="current-password"
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isSubmitting}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Error notification if incorrect */}
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Đăng nhập Quản trị</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
