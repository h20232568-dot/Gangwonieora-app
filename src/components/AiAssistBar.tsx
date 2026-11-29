import { Loader2, Sparkles } from 'lucide-react';
import { AiState, aiFailureHint, readAiUses } from '../lib/aiClient';

interface AiAssistBarProps {
  /** 버튼 글자 (예: 'AI로 분석') */
  label: string;
  /** 버튼 옆 설명 */
  description: string;
  state: AiState;
  cooldown?: boolean;
  onRun: () => void;
  /** 성공했을 때 보여 줄 문구 */
  successText?: string;
}

/** 'AI로 ○○' 버튼과 결과 안내 — 누를 때만 AI를 한 번 부른다 */
export function AiAssistBar({ label, description, state, cooldown, onRun, successText = 'AI 결과로 바꿨어요.' }: AiAssistBarProps) {
  const loading = state.status === 'loading';
  return (
    <div className="rounded-[12px] bg-[#1B2F4A] border border-[#2A3B55] px-3 py-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11.5px] text-[#AAB4C3] leading-snug min-w-0">
          {description}{' '}
          <span className="text-[#7D8899]">하루 사용 한도가 작아서 누를 때만 한 번 요청해요 · 이 기기에서 오늘 {readAiUses()}회</span>
        </p>
        <button
          type="button"
          onClick={onRun}
          disabled={loading || cooldown}
          className="h-9 px-3 rounded-[10px] text-[12px] font-bold bg-[#13233A] border border-[#FFC94A]/60 text-[#FFE29A] hover:border-[#FFC94A] disabled:opacity-50 shrink-0 flex items-center gap-1.5"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>{loading ? 'AI 작업 중…' : label}</span>
        </button>
      </div>
      {state.status === 'ok' && <p className="text-[12px] text-[#3DD68C]">{successText}</p>}
      {state.status === 'failed' && (
        <p className="text-[12px] leading-relaxed text-[#FFE29A] bg-[#3A2911] border border-[#FFC94A]/30 rounded-[10px] px-2.5 py-2">
          AI 결과를 받지 못했어요{state.reason ? ` (사유: ${state.reason})` : ''}. {aiFailureHint(state.kind)}
        </p>
      )}
    </div>
  );
}
