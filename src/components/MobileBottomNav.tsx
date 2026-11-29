import { MapPin, TrendingUp, FileText, Building2, Sparkles, Inbox } from 'lucide-react';
import { TabId, UserRole } from '../types/space';

interface MobileBottomNavProps {
  activeTab: TabId;
  userRole: UserRole;
  onSelectTab: (tab: TabId) => void;
  activityCount?: number;
}

const FOUNDER_TABS: Array<{ id: TabId; label: string; icon: typeof MapPin }> = [
  { id: 'explore', label: '공간 찾기', icon: MapPin },
  { id: 'trend', label: '요즘 상권', icon: TrendingUp },
  { id: 'proposal', label: '제안서', icon: FileText },
  { id: 'promo', label: '팝업 홍보', icon: Sparkles },
  { id: 'activity', label: '매칭함', icon: Inbox },
];

const OWNER_TABS: Array<{ id: TabId; label: string; icon: typeof MapPin }> = [
  { id: 'diagnose', label: '공실 진단', icon: Building2 },
  { id: 'explore', label: '주변 시세', icon: MapPin },
  { id: 'trend', label: '상권 분석', icon: TrendingUp },
  { id: 'activity', label: '매칭함', icon: Inbox },
];

export function MobileBottomNav({
  activeTab,
  userRole,
  onSelectTab,
  activityCount = 0,
}: MobileBottomNavProps) {
  const tabs = userRole === 'owner' ? OWNER_TABS : FOUNDER_TABS;
  const activeColorClass = userRole === 'owner' ? 'text-[#FFC94A]' : 'text-[#4C9BFF]';
  const gridColsClass = userRole === 'owner' ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <nav
      aria-label="하단 앱 메뉴"
      className={`h-[62px] shrink-0 bg-[#0B1626]/95 backdrop-blur-md border-t border-[#2A3B55] grid ${gridColsClass} items-center z-30`}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`relative h-full min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
              isActive ? activeColorClass : 'text-[#7D8899] hover:text-[#AAB4C3]'
            }`}
          >
            <div className="relative">
              <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.3 : 1.7} />
              {tab.id === 'activity' && activityCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FFC94A] text-[#0B1626] text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {activityCount}
                </span>
              )}
            </div>
            <span
              className={`text-[10.5px] leading-none tracking-tight whitespace-nowrap ${
                isActive ? 'font-bold' : 'font-medium'
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
