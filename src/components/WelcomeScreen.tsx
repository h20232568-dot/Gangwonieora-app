import { useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, Building2, Check, Loader2, LogIn, Sparkles } from 'lucide-react';
import { UserRole } from '../types/space';

interface WelcomeScreenProps {
  user: User | null;
  authReady: boolean;
  selectedRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  onSignIn: () => Promise<User | null>;
  onSignOut: () => Promise<void>;
  onEnterApp: (role: UserRole) => void;
}

export function WelcomeScreen({
  user,
  authReady,
  selectedRole,
  onSelectRole,
  onSignIn,
  onSignOut,
  onEnterApp,
}: WelcomeScreenProps) {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const proceedToApp = (role: UserRole) => {
    setIsLeaving(true);
    window.setTimeout(() => {
      onEnterApp(role);
    }, 260);
  };

  const handleGoogleLoginAndEnter = async () => {
    setIsSigningIn(true);
    try {
      const signedIn = await onSignIn();
      if (signedIn) {
        proceedToApp(selectedRole);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const isOwner = selectedRole === 'owner';

  return (
    <div
      className={`absolute inset-0 z-[500] bg-[#03070E] overflow-hidden flex flex-col justify-between transition-opacity duration-300 ${
        isLeaving ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Illuminated Navy Canvas (Dark -> Bright Poster Gradient) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-poster-grad animate-intro-brighten"
      />

      {/* Sudden Pinpoint Light Burst & Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[22%] flex items-center justify-center"
      >
        <div className="w-[460px] h-[460px] rounded-full bg-glow-orb animate-intro-bloom" />
        <div
          className="absolute w-64 h-[3px] rounded-full animate-intro-spark"
          style={{
            background:
              'linear-gradient(90deg, rgba(255,246,214,0) 0%, #FFF6D6 50%, rgba(255,246,214,0) 100%)',
          }}
        />
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-y-auto px-6 pt-12 pb-8 flex flex-col justify-between gap-6">
        {/* Top Brand Identity */}
        <div className="text-center space-y-4 animate-intro-content">
          <div className="relative inline-flex items-center justify-center">
            <div
              aria-hidden="true"
              className="absolute -inset-4 rounded-full bg-glow-orb opacity-80 animate-glow-pulse"
            />
            <img
              src="/assets/aistudio/image_a0e02f8c.png"
              alt="강원이어라 앱 아이콘"
              className="relative w-20 h-20 rounded-[22px] object-cover border border-[#FFC94A]/40 shadow-[0_12px_36px_rgba(0,0,0,0.55)]"
            />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-brand text-[34px] leading-none text-[#F2F4F6] tracking-wide">
              강원이어라
            </h1>
            <p className="text-[13px] font-medium text-[#FFE29A]">
              손끝 하나의 거리 · 강원 원도심 빈 상가 단기 매칭
            </p>
          </div>
        </div>

        {/* Role Selector + Login Actions */}
        <div className="space-y-5 animate-intro-actions">
          <div className="space-y-2.5">
            <p className="text-[12.5px] font-semibold text-[#AAB4C3] text-center">
              어떤 역할로 시작할까요?
            </p>

            <div className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label="역할 선택">
              <button
                type="button"
                role="radio"
                aria-checked={selectedRole === 'founder'}
                onClick={() => onSelectRole('founder')}
                className={`w-full text-left p-4 rounded-[18px] border transition-all flex items-center gap-3.5 min-h-[76px] ${
                  selectedRole === 'founder'
                    ? 'bg-[#11365F]/90 border-[#4C9BFF] shadow-glow-blue'
                    : 'bg-[#13233A]/85 border-[#2A3B55] hover:border-[#4C9BFF]/50'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                    selectedRole === 'founder'
                      ? 'bg-[#2A73E0] text-white'
                      : 'bg-[#1B2F4A] text-[#7CC4FF]'
                  }`}
                >
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-[#F2F4F6]">
                      청년 창업자 · 기획자
                    </span>
                    {selectedRole === 'founder' && (
                      <Check className="w-4 h-4 text-[#7CC4FF] shrink-0" />
                    )}
                  </div>
                  <p className="text-[12px] text-[#AAB4C3] mt-0.5 leading-snug">
                    팝업·생일카페 공간을 찾고 제안서와 홍보물을 만들어요
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={selectedRole === 'owner'}
                onClick={() => onSelectRole('owner')}
                className={`w-full text-left p-4 rounded-[18px] border transition-all flex items-center gap-3.5 min-h-[76px] ${
                  selectedRole === 'owner'
                    ? 'bg-[#3A2911]/85 border-[#FFC94A] shadow-glow-gold'
                    : 'bg-[#13233A]/85 border-[#2A3B55] hover:border-[#FFC94A]/50'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${
                    selectedRole === 'owner'
                      ? 'bg-[#FFC94A] text-[#0B1626]'
                      : 'bg-[#1B2F4A] text-[#FFC94A]'
                  }`}
                >
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-[#F2F4F6]">건물주</span>
                    {selectedRole === 'owner' && (
                      <Check className="w-4 h-4 text-[#FFC94A] shrink-0" />
                    )}
                  </div>
                  <p className="text-[12px] text-[#AAB4C3] mt-0.5 leading-snug">
                    빈 상가 적정 대여료를 진단해 등록하고 제안을 수락해요
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Auth & Start Actions */}
          <div className="space-y-2.5 pt-1">
            {!authReady ? (
              <div className="h-[52px] rounded-[14px] bg-[#13233A] border border-[#2A3B55] flex items-center justify-center gap-2 text-[13px] text-[#AAB4C3]">
                <Loader2 className="w-4 h-4 animate-spin text-[#FFC94A]" />
                <span>계정 상태 확인 중...</span>
              </div>
            ) : user ? (
              <>
                <div className="flex items-center justify-center gap-2 text-[12px]">
                  <span className="text-[#3DD68C] font-semibold">
                    {user.displayName ? `${user.displayName}님으로 로그인됨` : 'Google 계정 로그인됨'}
                  </span>
                  <span className="text-[#2A3B55]" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="text-[#AAB4C3] hover:text-[#F2F4F6] underline underline-offset-2"
                  >
                    계정 전환
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => proceedToApp(selectedRole)}
                  className={`w-full h-[54px] rounded-[14px] text-[14.5px] font-bold flex items-center justify-center gap-2 transition-colors ${
                    isOwner
                      ? 'bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] shadow-glow-gold'
                      : 'bg-[#2A73E0] hover:bg-[#2362C2] text-white shadow-glow-blue'
                  }`}
                >
                  <span>{isOwner ? '건물주 모드로 시작하기' : '청년 모드로 시작하기'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={handleGoogleLoginAndEnter}
                  className={`w-full h-[54px] rounded-[14px] text-[14.5px] font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${
                    isOwner
                      ? 'bg-[#FFC94A] hover:bg-[#FFE29A] text-[#0B1626] shadow-glow-gold'
                      : 'bg-[#2A73E0] hover:bg-[#2362C2] text-white shadow-glow-blue'
                  }`}
                >
                  {isSigningIn ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Google 로그인 중...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" />
                      <span>Google 로그인 후 시작하기</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => proceedToApp(selectedRole)}
                  className="w-full h-11 rounded-[12px] text-[13px] font-semibold text-[#AAB4C3] hover:text-[#F2F4F6] hover:bg-[#13233A]/70 transition-colors flex items-center justify-center gap-1"
                >
                  <span>로그인 없이 먼저 둘러보기</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
