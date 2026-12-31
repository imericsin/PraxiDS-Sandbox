import { keyframes, styled } from '@mui/material/styles';
import { useLayoutEffect, useRef, useState } from 'react';
import { animate, duration, easeOut, reducedMotion, AdvisorMessage, AdvisorPanelHeader, Button, Composer, ComposerGroup, SuggestionsCard, UserMessage, WorkingMessage, c, r, t, IconButton, LucideIcon, type Effort } from '../ds';
import { printChat } from './chatWindow';

/** Chat window (Figma: ChatWindow, 158:688). The screen places it; this is what's inside. */

/** docked = window over the page, above its tab; side = pinned beside the page; full = in place of the page. */
export type ChatPanelView = 'docked' | 'side' | 'full';

/**
 * How a chat arrives.
 * rise: a window opening above its tab. fade: another chat in the same place.
 * takeover: a new chat sliding up over the one that was there, which recedes (leave).
 */
export type ChatPanelMotion = 'rise' | 'fade' | 'takeover' | 'leave';
export const TAKEOVER_MS = duration.panel;

export interface ChatDraft {
  text: string;
  auto: boolean;
  effort: Effort;
  attachments: File[];
  /** Picked for a new chat. Only takes effect when the first message is sent. */
  projectId?: string;
}
export const emptyDraft: ChatDraft = { text: '', auto: false, effort: 'standard', attachments: [] };

const glow = keyframes`0%, 40% { box-shadow: 0 0 0 2px ${c('ai/default')}; } 100% { box-shadow: 0 0 0 2px transparent; }`;

const rest: Keyframe = { opacity: 1, transform: 'none' };
const arrivals: Record<Exclude<ChatPanelMotion, 'leave'>, { from: Keyframe; duration: number; easing: string }> = {
  rise: { from: { opacity: 0, transform: 'translateY(12px)' }, duration: duration.base, easing: easeOut },
  fade: { from: { opacity: 0, transform: 'none' }, duration: duration.fast, easing: easeOut },
  takeover: { from: { opacity: 1, transform: 'translateY(100%)' }, duration: TAKEOVER_MS, easing: easeOut },
};

/** Not CSS keyframes: those restart when a chat is replaced while it's still sliding in. */
function play(el: HTMLElement, motion: ChatPanelMotion) {
  if (motion === 'leave') {
    if (!reducedMotion()) animate(el, rest, { opacity: 0.35, transform: 'scale(0.95)' }, { duration: TAKEOVER_MS, easing: easeOut, fill: 'forwards' });
  } else if (reducedMotion()) {
    animate(el, { opacity: 0, transform: 'none' }, rest, { duration: duration.base, easing: easeOut });
  } else {
    const { from, ...timing } = arrivals[motion];
    animate(el, from, rest, timing);
  }
}

const Root = styled('section', { shouldForwardProp: (p) => p !== 'motion' })<{ motion?: ChatPanelMotion }>(({ motion }) => ({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: c('bg/surface'),
  borderRadius: r('lg'),
  overflow: 'hidden',
  '& .composer': { borderRadius: r('lg') },
  ...(motion === 'takeover' && {
    // Once it lands, the ring shows where to type.
    '& .composer': { borderRadius: r('lg'), animation: `${glow} 1100ms ease-out ${TAKEOVER_MS - 120}ms backwards` },
  }),
}));

/** Sample follow-up questions: no Advisor is connected, so Generate just shows the next four. */
const SUGGESTIONS = [
  'How would this change if the renewal price were fixed for three years?',
  'Can you draft the memo paragraph comparing the renewal price to the Q4 SSP range?',
  'Does the termination for convenience clause change the contract term?',
  'What should we disclose if we conclude there is no material right?',
  'Which other contracts have a similar renewal option?',
  'What evidence supports the stand-alone selling price range?',
  'How should we document this conclusion for the audit file?',
  'Would a volume discount change the conclusion?',
];

/** An Advisor answer with its actions. The suggestions icon opens the Suggestions card under it; picking one asks it. */
export function AdvisorAnswer({ text, onAsk, onDownload }: { text: string; onAsk: (text: string) => void; onDownload: () => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(0);
  return (
    <AdvisorMessage
      onCopy={() => navigator.clipboard?.writeText(text)}
      onDownload={onDownload}
      onSuggest={() => setOpen((v) => !v)}
      suggesting={open}
      after={
        open ? (
          <SuggestionsCard
            suggestions={[0, 1, 2, 3].map((i) => SUGGESTIONS[(from + i) % SUGGESTIONS.length])}
            onClose={() => setOpen(false)}
            onGenerate={() => setFrom((x) => (x + 4) % SUGGESTIONS.length)}
            onPick={(question) => {
              setOpen(false);
              onAsk(question);
            }}
          />
        ) : null
      }
    >
      {text}
    </AdvisorMessage>
  );
}

export interface ChatPanelProps {
  title: string;
  messages: { id: string; role: 'user' | 'advisor'; text: string }[];
  busy: boolean;
  draft: ChatDraft;
  onDraftChange: (draft: ChatDraft) => void;
  onSend: (text: string) => void;
  projects: { id: string; name: string }[];
  /** The project the chat belongs to, once it has started. */
  projectId?: string;
  view: ChatPanelView;
  motion?: ChatPanelMotion;
  /** False when the page is too narrow to hold the chat beside it. */
  canPin: boolean;
  onSwitchView: () => void;
  onMore: (anchor: HTMLElement) => void;
  moreOpen: boolean;
  /** Minimizes the chat. Its tab stays. */
  onClose: () => void;
  /** "Create new project" in the project menu of a chat that hasn't started. */
  onCreateProject?: () => void;
  /** Shows the "part of a project" banner with Open in project. Leave it out on the project's own page. */
  onOpenProject?: () => void;
}

export function ChatPanel({ title, messages, busy, draft, onDraftChange, onSend, projects, projectId, view, motion, canPin, onSwitchView, onMore, moreOpen, onClose, onCreateProject, onOpenProject }: ChatPanelProps) {
  const project = projects.find((x) => x.id === projectId)?.name;
  /** The person closed the project banner. The project then shows under the title instead. */
  const [bannerClosed, setBannerClosed] = useState(false);
  // The banner is for the full view. In the small chat, the project under the title is the way in.
  const banner = !!project && !!onOpenProject && !bannerClosed && view === 'full';
  const thread = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (root.current && motion) play(root.current, motion);
  }, [motion]);
  const set = (patch: Partial<ChatDraft>) => onDraftChange({ ...draft, ...patch });
  const column = { width: '100%', maxWidth: view === 'full' ? 744 : undefined, margin: '0 auto' };
  const leaving = motion === 'leave';

  // Not scrollIntoView: that would also scroll the frame this slides in.
  useLayoutEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [messages.length, busy]);

  return (
    // The leaving copy is only there to be seen.
    <Root ref={root} motion={motion} aria-label={`Chat: ${title}`} aria-hidden={leaving || undefined} {...(leaving ? ({ inert: '' } as object) : {})}>
      <AdvisorPanelHeader title={title} project={banner ? undefined : project} onProjectClick={onOpenProject} view={view} onMore={onMore} moreOpen={moreOpen} onSwitchView={onSwitchView} switchDisabled={view === 'docked' && !canPin} onClose={onClose} />
      {/* Away from the project's page: one line saying where the chat belongs, with the way there (Figma: Dec 30 deck, "Open in project"). */}
      {banner ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, padding: '0 6px 0 12px', backgroundColor: c('bg/sunken'), borderBottom: `1px solid ${c('line/soft')}`, flexShrink: 0 }}>
          {/* The line is centred, so this balances the close button. */}
          <span style={{ flex: 1, minWidth: 28 }} />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, ...t('Small/Label'), color: c('text/secondary') }}>
            <LucideIcon name="folder" size={14} />
            <span title={project} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              This chat is part of{' '}
              <span style={{ ...t('Small/Label strong'), color: c('text/default') }}>{project}</span>
            </span>
          </span>
          <Button variant="secondary" size="small" startIcon="open_in_new" onClick={onOpenProject} sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
            Open in project
          </Button>
          <span style={{ flex: 1 }} />
          <IconButton icon={<LucideIcon name="x" />} label="Dismiss" onClick={() => setBannerClosed(true)} />
        </div>
      ) : null}

      <div ref={thread} style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', padding: '12px 16px' }}>
        <div style={{ ...column, marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* A new chat is Figma's Zero state: empty, with or without a project picked in the composer. */}
          {messages.map((m) => (m.role === 'user' ? <UserMessage key={m.id}>{m.text}</UserMessage> : <AdvisorAnswer key={m.id} text={m.text} onAsk={onSend} onDownload={() => printChat(title, messages)} />))}
          {busy ? <WorkingMessage /> : null}
        </div>
      </div>

      <div style={column}>
        {/* A project can only be picked before the first message. After that it's permanent, and in the header. */}
        <ComposerGroup projects={projects} projectId={draft.projectId} onProjectChange={projectId || messages.length ? undefined : (id) => set({ projectId: id })} onCreateProject={onCreateProject}>
          <div className="composer">
            <Composer
              width="100%"
              value={draft.text}
              onChange={(text) => set({ text })}
              onSend={onSend}
              auto={draft.auto}
              onAutoChange={(auto) => set({ auto })}
              effort={draft.effort}
              onEffortChange={(effort) => set({ effort })}
              attachments={draft.attachments}
              onAttach={(files) => set({ attachments: [...draft.attachments, ...files] })}
              onRemoveAttachment={(i) => set({ attachments: draft.attachments.filter((_, j) => j !== i) })}
              busy={busy}
            />
          </div>
        </ComposerGroup>
      </div>
    </Root>
  );
}
