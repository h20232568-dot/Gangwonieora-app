import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { onSnapshot, query, where } from 'firebase/firestore';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';
import { MobileTopBar } from './components/MobileTopBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ExploreTab } from './components/ExploreTab';
import { TrendTab } from './components/TrendTab';
import { LandlordDiagnoseTab } from './components/LandlordDiagnoseTab';
import { YouthProposalTab } from './components/YouthProposalTab';
import { PromoTab } from './components/PromoTab';
import { ActivityTab } from './components/ActivityTab';
import { WelcomeScreen } from './components/WelcomeScreen';
import { VACANT_SPACES } from './data/spaces';
import {
  auth,
  checkAuthRedirectResult,
  deleteDiagnosisInDb,
  deleteSpaceInDb,
  ensureUserProfile,
  getFirebaseCollectionRef,
  handleFirestoreError,
  mapFirestoreSpace,
  OperationType,
  seedStarterSpacesIfMissing,
  signInWithGoogle,
  signOutUser,
  updateProposalStatusInDb,
} from './lib/firebase';
import {
  DiagnosisRecord,
  ProposalRecord,
  TabId,
  UserRole,
  VacantSpace,
} from './types/space';

interface AuthErrorModalState {
  code: string;
  title: string;
  message: string;
  hostname?: string;
}

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [userRole, setUserRole] = useState<UserRole>('founder');
  const [activeTab, setActiveTab] = useState<TabId>('explore');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorModalState | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);

  const [dbSpaces, setDbSpaces] = useState<VacantSpace[]>([]);
  const [sentProposals, setSentProposals] = useState<ProposalRecord[]>([]);
  const [receivedProposals, setReceivedProposals] = useState<ProposalRecord[]>([]);
  const [diagnoses, setDiagnoses] = useState<DiagnosisRecord[]>([]);

  const [selectedSpaceForProposal, setSelectedSpaceForProposal] = useState<VacantSpace | null>(null);
  const [focusedSpaceId, setFocusedSpaceId] = useState<string | null>(null);

  const reportAuthError = (err: unknown) => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : 'auth/unknown';
    const hostname = typeof window !== 'undefined' ? window.location.hostname : '';

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return;
    }

    if (code === 'auth/unauthorized-domain') {
      setAuthError({
        code,
        hostname,
        title: 'Firebase 승인된 도메인 등록 필요',
        message: `현재 접속 주소(${hostname})가 Firebase Authentication의 승인된 도메인에 등록되지 않아 Google 로그인이 차단되었어요. Firebase Console → Authentication → 설정 → 승인된 도메인에 아래 주소를 추가하면 즉시 로그인돼요.`,
      });
      return;
    }

    if (code === 'auth/popup-blocked') {
      setAuthError({
        code,
        title: '로그인 팝업이 차단되었어요',
        message: '브라우저 팝업 차단을 허용하거나 일반 브라우저에서 다시 시도해 주세요.',
      });
      return;
    }

    setAuthError({
      code,
      title: 'Google 로그인 실패',
      message:
        err instanceof Error
          ? `로그인 처리 중 오류가 발생했어요 (${code}): ${err.message}`
          : `로그인 처리 중 오류가 발생했어요 (${code}).`,
    });
  };

  useEffect(() => {
    checkAuthRedirectResult().catch(reportAuthError);

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
          await seedStarterSpacesIfMissing(nextUser.uid);
        } catch (err) {
          console.warn('Initial user sync skipped:', err);
        }
      } else {
        setSentProposals([]);
        setReceivedProposals([]);
        setDiagnoses([]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const path = 'spaces';
    const unsub = onSnapshot(
      getFirebaseCollectionRef('spaces'),
      (snapshot) => {
        const list = snapshot.docs.map((d) =>
          mapFirestoreSpace(d.data() as Record<string, unknown>)
        );
        setDbSpaces(list);
      },
      (error) => {
        console.warn('Firestore spaces listener fallback:', error);
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Keep starter spaces visible even if Firestore is temporarily unreachable
        }
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;

    const unsubSent = onSnapshot(
      query(getFirebaseCollectionRef('proposals'), where('applicantUid', '==', user.uid)),
      (snap) => {
        setSentProposals(snap.docs.map((d) => d.data() as ProposalRecord));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'proposals');
      }
    );

    const unsubReceived = onSnapshot(
      query(getFirebaseCollectionRef('proposals'), where('spaceOwnerUid', '==', user.uid)),
      (snap) => {
        setReceivedProposals(snap.docs.map((d) => d.data() as ProposalRecord));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'proposals');
      }
    );

    const unsubDiag = onSnapshot(
      query(getFirebaseCollectionRef('diagnoses'), where('ownerUid', '==', user.uid)),
      (snap) => {
        setDiagnoses(snap.docs.map((d) => d.data() as DiagnosisRecord));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'diagnoses');
      }
    );

    return () => {
      unsubSent();
      unsubReceived();
      unsubDiag();
    };
  }, [authReady, user]);

  const mergedSpaces = useMemo(() => {
    if (dbSpaces.length === 0) return VACANT_SPACES;
    const dbIds = new Set(dbSpaces.map((s) => s.id));
    const missingStarters = VACANT_SPACES.filter((s) => !dbIds.has(s.id));
    const customSpaces = dbSpaces.filter((s) => !s.isSeeded);
    const seededDb = dbSpaces.filter((s) => s.isSeeded);
    return [...customSpaces, ...seededDb, ...missingStarters];
  }, [dbSpaces]);

  const mySpaces = useMemo(() => {
    if (!user) return [];
    return dbSpaces.filter((s) => s.ownerUid === user.uid && !s.isSeeded);
  }, [dbSpaces, user]);

  const handleSignIn = async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const signedIn = await signInWithGoogle();
      return signedIn;
    } catch (err) {
      console.warn('Google sign-in failed:', err);
      reportAuthError(err);
      return null;
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const handleCopyHostname = async () => {
    if (!authError?.hostname) return;
    try {
      await navigator.clipboard.writeText(authError.hostname);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = authError.hostname;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedHost(true);
    setTimeout(() => setCopiedHost(false), 2000);
  };

  const handleEnterFromWelcome = (role: UserRole) => {
    setUserRole(role);
    setActiveTab(role === 'owner' ? 'diagnose' : 'explore');
    setShowWelcome(false);
  };

  const handleStartProposalFromMap = (space: VacantSpace) => {
    setUserRole('founder');
    setSelectedSpaceForProposal(space);
    setActiveTab('proposal');
  };

  const handleStartPromoFromMap = (space: VacantSpace) => {
    setUserRole('founder');
    setSelectedSpaceForProposal(space);
    setActiveTab('promo');
  };

  const handleSpaceRegisteredFromDiagnose = (space: VacantSpace) => {
    setFocusedSpaceId(space.id);
    setActiveTab('explore');
  };

  const handleViewSpaceFromOtherTab = (space: VacantSpace) => {
    setFocusedSpaceId(space.id);
    setActiveTab('explore');
  };

  const pendingReceivedCount = receivedProposals.filter((p) => p.status === 'pending').length;
  const acceptedSentCount = sentProposals.filter((p) => p.status === 'accepted').length;
  const activityBadgeCount = userRole === 'owner' ? pendingReceivedCount : acceptedSentCount;

  return (
    <div className="min-h-[100dvh] w-full bg-[#070F1B] md:py-3 md:px-4 flex items-center justify-center">
      <div className="w-full h-[100dvh] md:w-[430px] md:h-[min(880px,calc(100dvh-24px))] bg-[#0B1626] md:rounded-[28px] md:border md:border-[#2A3B55] md:shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden relative flex flex-col">
        {showWelcome ? (
          <WelcomeScreen
            user={user}
            authReady={authReady}
            selectedRole={userRole}
            onSelectRole={setUserRole}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onEnterApp={handleEnterFromWelcome}
          />
        ) : (
          <>
            <MobileTopBar
              userRole={userRole}
              user={user}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onGoHome={() => setShowWelcome(true)}
            />

            <main className="flex-1 min-h-0 relative overflow-hidden">
              {activeTab === 'explore' && (
                <ExploreTab
                  userRole={userRole}
                  spaces={mergedSpaces}
                  focusedSpaceId={focusedSpaceId}
                  onStartProposal={handleStartProposalFromMap}
                  onStartPromo={handleStartPromoFromMap}
                  onStartDiagnose={() => setActiveTab('diagnose')}
                />
              )}

              {activeTab === 'trend' && (
                <TrendTab
                  userRole={userRole}
                  spaces={mergedSpaces}
                  onViewSpaceOnMap={handleViewSpaceFromOtherTab}
                  onStartProposal={handleStartProposalFromMap}
                  onStartDiagnose={() => setActiveTab('diagnose')}
                />
              )}

              {activeTab === 'proposal' && (
                <YouthProposalTab
                  spaces={mergedSpaces}
                  preselectedSpace={selectedSpaceForProposal}
                  user={user}
                  onRequireSignIn={handleSignIn}
                  onOpenActivity={() => setActiveTab('activity')}
                />
              )}

              {activeTab === 'diagnose' && (
                <LandlordDiagnoseTab
                  user={user}
                  onRequireSignIn={handleSignIn}
                  onSpaceRegistered={handleSpaceRegisteredFromDiagnose}
                />
              )}

              {activeTab === 'promo' && (
                <PromoTab spaces={mergedSpaces} preselectedSpace={selectedSpaceForProposal} />
              )}

              {activeTab === 'activity' && (
                <ActivityTab
                  userRole={userRole}
                  user={user}
                  onSignIn={handleSignIn}
                  sentProposals={sentProposals}
                  receivedProposals={receivedProposals}
                  diagnoses={diagnoses}
                  mySpaces={mySpaces}
                  onUpdateProposalStatus={updateProposalStatusInDb}
                  onDeleteSpace={deleteSpaceInDb}
                  onDeleteDiagnosis={deleteDiagnosisInDb}
                  onViewSpaceOnMap={handleViewSpaceFromOtherTab}
                />
              )}
            </main>

            <MobileBottomNav
              activeTab={activeTab}
              userRole={userRole}
              onSelectTab={setActiveTab}
              activityCount={activityBadgeCount}
            />
          </>
        )}

        {authError && (
          <div
            className="fixed md:absolute inset-0 z-[700] bg-[#070F1B]/80 backdrop-blur-xs flex items-end md:items-center justify-center p-3"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-error-title"
          >
            <div className="bg-[#13233A] border border-[#2A3B55] rounded-[24px] w-full p-5 shadow-card-dark space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="w-10 h-10 rounded-[12px] bg-[#3A2911] text-[#FFC94A] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={() => setAuthError(null)}
                  aria-label="닫기"
                  className="p-1.5 text-[#AAB4C3] hover:text-[#F2F4F6]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <h3 id="auth-error-title" className="text-[14px] font-bold text-[#F2F4F6]">
                  {authError.title}
                </h3>
                <p className="text-[12px] text-[#AAB4C3] mt-1.5 leading-relaxed">
                  {authError.message}
                </p>
              </div>

              {authError.hostname && (
                <div className="bg-[#1B2F4A] border border-[#2A3B55] rounded-[12px] p-2.5 flex items-center justify-between gap-2">
                  <code className="text-[12px] font-mono text-[#7CC4FF] truncate">
                    {authError.hostname}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyHostname}
                    className="px-2.5 py-1.5 rounded-[8px] bg-[#13233A] border border-[#2A3B55] text-[11px] font-bold text-[#F2F4F6] inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedHost ? (
                      <>
                        <Check className="w-3 h-3 text-[#3DD68C]" />
                        <span>복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>도메인 복사</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="w-full h-11 rounded-[12px] bg-[#2A73E0] text-white text-[12px] font-bold"
              >
                확인
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
