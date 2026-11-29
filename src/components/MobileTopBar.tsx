import { User } from 'firebase/auth';
import { LogIn, LogOut } from 'lucide-react';
import { UserRole } from '../types/space';

interface MobileTopBarProps {
  userRole: UserRole;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onGoHome: () => void;
}

export function MobileTopBar({
  userRole,
  user,
  onSignIn,
  onSignOut,
  onGoHome,
}: MobileTopBarProps) {
  return (
    <header className="h-[56px] shrink-0 bg-[#0B1626] border-b border-[#2A3B55] px-3.5 flex items-center justify-between gap-2 z-30">
      {/* Brand Icon + ChusaSarang Font -> Return to Welcome Screen */}
      <button
        type="button"
        onClick={onGoHome}
        aria-label="처음 화면으로 이동"
        className="flex items-center gap-2 min-w-0 min-h-[44px] pr-1.5 rounded-[10px] hover:opacity-85 active:scale-[0.98] transition-all text-left"
      >
        <img
          src="/assets/aistudio/image_a0e02f8c.png"
          alt="강원이어라 아이콘"
          className="w-8 h-8 rounded-[10px] object-cover shrink-0 border border-[#2A3B55]"
        />
        <span className="font-brand text-[20px] leading-none text-[#F2F4F6] tracking-wide truncate">
          강원이어라
        </span>
      </button>

      {/* Active Role Text + Auth */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className={`text-[12px] font-semibold whitespace-nowrap ${
            userRole === 'owner' ? 'text-[#FFC94A]' : 'text-[#7CC4FF]'
          }`}
        >
          {userRole === 'owner' ? '건물주' : '청년'}
        </span>

        {user ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`${user.displayName || '사용자'} · 로그아웃`}
            aria-label="로그아웃"
            className="h-8 px-2 rounded-[10px] bg-[#1B2F4A] border border-[#2A3B55] text-[#F2F4F6] hover:border-[#4C9BFF] flex items-center gap-1 text-[11px] font-medium"
          >
            <span className="max-w-[46px] truncate hidden sm:inline">
              {user.displayName?.split(' ')[0] || '나'}
            </span>
            <LogOut className="w-3.5 h-3.5 text-[#AAB4C3]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            aria-label="Google 로그인"
            className="h-8 px-2.5 rounded-[10px] bg-[#1B2F4A] border border-[#2A3B55] hover:border-[#4C9BFF] text-[#F2F4F6] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5 text-[#7CC4FF]" />
            <span>로그인</span>
          </button>
        )}
      </div>
    </header>
  );
}
