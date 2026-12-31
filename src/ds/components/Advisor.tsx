import ButtonBase, { type ButtonBaseProps } from '@mui/material/ButtonBase';
import InputBase from '@mui/material/InputBase';
import { keyframes, styled } from '@mui/material/styles';
import { useState, type ReactNode } from 'react';
import { c, focusRing, r, state, stateLayer, t } from '../foundations/css';
import { AdvisorIcon, BrandMark, Icon, LucideIcon, type IconName } from '../icons/Icon';
import { Button, IconButton } from './Button';
import { CountBadge, type CountTone } from './DataDisplay';

/* ───────────────────────── Triage/Step tab ───────────────────────── */

export interface TriageStepTabProps extends Omit<ButtonBaseProps, 'children'> {
  icon: IconName;
  title: string;
  caption: string;
  count: number;
  tone?: CountTone;
  selected?: boolean;
}

/** Triage/Step tab — one of the four steps. Selected: bg/surface with a 3px accent underline. */
export function TriageStepTab({ icon, title, caption, count, tone = 'accent', selected, ...rest }: TriageStepTabProps) {
  return (
    <ButtonBase
      role="tab"
      aria-selected={!!selected}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        height: 57,
        px: '16px',
        flex: 1,
        justifyContent: 'flex-start',
        textAlign: 'left',
        backgroundColor: selected ? c('bg/surface') : 'transparent',
        boxShadow: selected ? `inset 0 -3px 0 ${c('accent/default')}` : undefined,
        '&:hover': { backgroundColor: selected ? c('bg/surface') : state.hover },
        '&.Mui-focusVisible': focusRing,
      }}
      {...rest}
    >
      <Icon name={icon} size={20} color={selected ? 'text/default' : 'text/secondary'} />
      <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
        <span style={{ ...t('Body/Strong'), color: selected ? c('text/default') : c('text/secondary') }}>{title}</span>
        <span style={{ ...t('Small/Caption'), color: c('text/tertiary') }}>{caption}</span>
      </span>
      <CountBadge count={count} tone={tone} />
    </ButtonBase>
  );
}

/* ───────────────────────── Advisor bar ───────────────────────── */

export interface AdvisorChat {
  id: string;
  name: string;
  /** docked = picture_in_picture, side = view_sidebar */
  view: 'docked' | 'side';
  /** project = lock, everything = public */
  scope: 'project' | 'everything';
}

const ChatTabRoot = styled('div', { shouldForwardProp: (p) => p !== 'pressed' })<{ pressed?: boolean }>(({ pressed }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  height: 24,
  padding: '0 4px 0 8px',
  borderRadius: r('sm'),
  backgroundColor: pressed ? state.active : 'transparent',
  cursor: 'pointer',
  '&:hover': { backgroundColor: pressed ? state.active : state.hover },
  '&:focus-visible': focusRing,
  '& .name': { ...t('Small/Label strong'), color: pressed ? c('text/default') : c('text/secondary'), maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
}));

/** Advisor bar/Chat tab — a chat pinned to the Advisor bar. Pressed while its panel is open. */
export function AdvisorChatTab({ chat, pressed, onClick, onClose }: { chat: AdvisorChat; pressed?: boolean; onClick?: () => void; onClose?: () => void }) {
  return (
    <ChatTabRoot pressed={pressed} role="button" tabIndex={0} aria-pressed={!!pressed} onClick={onClick} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick?.()}>
      <Icon name={chat.view === 'docked' ? 'picture_in_picture' : 'view_sidebar'} size={14} color="text/tertiary" />
      <Icon name={chat.scope === 'project' ? 'lock' : 'public'} size={14} color="text/tertiary" />
      <span className="name">{chat.name}</span>
      <ButtonBase
        aria-label={`Close ${chat.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onClose?.();
        }}
        sx={{ width: 16, height: 16, borderRadius: r('xs'), color: c('text/tertiary'), '&:hover': { backgroundColor: state.active } }}
      >
        <Icon name="close" size={14} />
      </ButtonBase>
    </ChatTabRoot>
  );
}

/** Advisor bar/Launcher — starts a new Advisor chat. AI blue. */
export function AdvisorLauncher({ open, ...rest }: Omit<ButtonBaseProps, 'children'> & { open?: boolean }) {
  return (
    <ButtonBase
      aria-pressed={!!open}
      sx={{ display: 'inline-flex', gap: '6px', height: 24, px: '8px', borderRadius: r('sm'), backgroundColor: open ? c('ai/subtle') : 'transparent', ...t('Small/Label strong'), color: c('ai/text'), '&:hover': { backgroundColor: c('ai/subtle') }, '&.Mui-focusVisible': focusRing }}
      {...rest}
    >
      <AdvisorIcon size={16} />
      Advisor
    </ButtonBase>
  );
}

export interface AdvisorBarProps {
  chats: AdvisorChat[];
  openChatId?: string | null;
  onChatClick?: (id: string) => void;
  onChatClose?: (id: string) => void;
  launcherOpen?: boolean;
  onLaunch?: () => void;
  onNotifications?: () => void;
  onHistory?: () => void;
}

/** Advisor bar — a 32px strip under the page, right-aligned: pinned chats, the launcher, notifications, chat history. */
export function AdvisorBar({ chats, openChatId, onChatClick, onChatClose, launcherOpen, onLaunch, onNotifications, onHistory }: AdvisorBarProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: 32, padding: '0 8px', backgroundColor: c('bg/app'), borderTop: `1px solid ${c('line/soft')}` }}>
      {chats.map((chat) => (
        <AdvisorChatTab key={chat.id} chat={chat} pressed={chat.id === openChatId} onClick={() => onChatClick?.(chat.id)} onClose={() => onChatClose?.(chat.id)} />
      ))}
      <AdvisorLauncher open={launcherOpen} onClick={onLaunch} />
      <IconButton icon="expand_more" label="Notifications" iconSize={18} sx={{ width: 20, height: 24, color: c('text/secondary') }} onClick={onNotifications} />
      <IconButton icon="history" label="Chat history" iconSize={18} sx={{ width: 24, height: 24, color: c('text/secondary') }} onClick={onHistory} />
    </div>
  );
}

/* ───────────────────────── Advisor panel/Header ───────────────────────── */

export interface AdvisorPanelHeaderProps {
  title: string;
  /** The project the chat belongs to, shown under the title. Leave it out until the first message is sent. */
  project?: string;
  /** Makes the project line a button: opens the project. */
  onProjectClick?: () => void;
  /** Docked and Sidebar are drawn in Figma; full is this library's addition. */
  view: 'docked' | 'side' | 'full';
  onMore?: (anchor: HTMLElement) => void;
  moreOpen?: boolean;
  /** Docked: pin to the sidebar. Sidebar: open in the window. Full: leave full screen. */
  onSwitchView?: () => void;
  switchDisabled?: boolean;
  /** Minimizes the chat. Its tab stays; only the X on the tab hides it. */
  onClose?: () => void;
}

const switchView = {
  docked: { icon: <LucideIcon name="square-arrow-right-enter" />, label: 'Pin to sidebar' },
  side: { icon: <LucideIcon name="picture-in-picture-2" />, label: 'Open in window' },
  full: { icon: <Icon name="close_fullscreen" size={16} />, label: 'Exit full screen' },
} as const;

const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } as const;

/** Advisor panel/Header (Figma 34:1361) — chat title, its project below if it has one, then More, the docked/sidebar switch, Minimize. */
export function AdvisorPanelHeader({ title, project, onProjectClick, view, onMore, moreOpen, onSwitchView, switchDisabled, onClose }: AdvisorPanelHeaderProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', padding: '6px 6px 6px 12px', backgroundColor: c('bg/surface'), borderBottom: `1px solid ${c('line/soft')}`, flexShrink: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
        <span title={title} style={{ ...t('Title/Card'), color: c('text/default'), ...oneLine }}>{title}</span>
        {project && onProjectClick ? (
          // Pressing the project opens it.
          <ButtonBase
            onClick={onProjectClick}
            title={`Open ${project}`}
            sx={{ alignSelf: 'flex-start', maxWidth: '100%', justifyContent: 'flex-start', gap: '6px', borderRadius: r('xs'), color: c('text/faint'), '&:hover': { color: c('text/default'), '& .name': { textDecoration: 'underline' } }, '&.Mui-focusVisible': focusRing }}
          >
            <LucideIcon name="folder-open" size={14} />
            <span className="name" style={{ ...t('Small/Caption'), ...oneLine }}>Project: {project}</span>
          </ButtonBase>
        ) : project ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <LucideIcon name="folder-open" size={14} color="text/faint" />
            <span title={project} style={{ ...t('Small/Caption'), color: c('text/faint'), ...oneLine }}>Project: {project}</span>
          </span>
        ) : null}
      </div>
      <IconButton icon={<LucideIcon name="ellipsis" />} label="More" aria-haspopup="menu" aria-expanded={!!moreOpen} active={moreOpen} onClick={(e) => onMore?.(e.currentTarget)} />
      <IconButton icon={switchView[view].icon} label={switchView[view].label} disabled={switchDisabled} onClick={onSwitchView} />
      <IconButton icon={<LucideIcon name="x" />} label="Minimize" onClick={onClose} />
    </div>
  );
}

/* ───────────────────────── Messages ───────────────────────── */

/** Message/User — a person's message: right-aligned, grey bubble. */
export function UserMessage({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <div style={{ maxWidth: '75%', padding: '8px 12px', borderRadius: 8, backgroundColor: c('bg/sunken'), ...t('Body/Reading'), color: c('text/default'), whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{children}</div>
    </div>
  );
}

/** Message/Citation — a numbered source after a sentence. */
export function Citation({ n, onClick }: { n: number; onClick?: () => void }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={`Source ${n}`}
      sx={{ height: 16, minWidth: 17, px: '4px', borderRadius: '3px', backgroundColor: c('bg/sunken'), boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t('Small/Tooltip'), color: c('text/secondary'), verticalAlign: 'text-top', '&:hover': { color: c('text/default') } }}
    >
      {n}
    </ButtonBase>
  );
}

export interface AdvisorMessageProps {
  children: ReactNode;
  sources?: number[];
  onCopy?: () => void;
  onDownload?: () => void;
  /** The suggestions icon was pressed. */
  onSuggest?: () => void;
  /** The suggestions card is open: the icon shows as active. */
  suggesting?: boolean;
  /** Shown under the actions: the Suggestions card. */
  after?: ReactNode;
}

/** Message/Advisor — plain reading text with numbered sources, then its actions: Copy, Download, Suggestions. */
export function AdvisorMessage({ children, sources = [], onCopy, onDownload, onSuggest, suggesting, after }: AdvisorMessageProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
      <div style={{ ...t('Body/Reading'), color: c('text/default'), whiteSpace: 'pre-wrap' }}>{children}</div>
      {sources.length ? (
        <div style={{ display: 'flex', gap: 4 }}>
          {sources.map((n) => (
            <Citation key={n} n={n} />
          ))}
        </div>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginLeft: -4 }}>
        <IconButton icon={<LucideIcon name="copy" />} label="Copy answer" onClick={onCopy} />
        <IconButton icon={<LucideIcon name="download" />} label="Download" onClick={onDownload} />
        <IconButton icon={<LucideIcon name="sparkles" />} label="Suggest what to ask next" aria-expanded={!!suggesting} active={suggesting} onClick={onSuggest} />
      </div>
      {after}
    </div>
  );
}

/* ───────────────────────── Advisor/Suggestions ───────────────────────── */

export interface SuggestionsCardProps {
  suggestions: string[];
  /** A suggestion was picked: ask it. */
  onPick?: (text: string) => void;
  onClose?: () => void;
  /** Generate was pressed, with what the person typed (may be empty). */
  onGenerate?: (text: string) => void;
}

/** Suggestions (Figma: Dec 28 deck, 05) — opened by the suggestions icon under an answer: questions to ask next, and a field to ask for more. */
export function SuggestionsCard({ suggestions, onPick, onClose, onGenerate }: SuggestionsCardProps) {
  const [wish, setWish] = useState('');
  const generate = () => {
    onGenerate?.(wish.trim());
    setWish('');
  };
  return (
    <section aria-label="Suggested questions" style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', padding: 12, borderRadius: 10, backgroundColor: c('bg/surface'), boxShadow: `inset 0 0 0 1px ${c('line/default')}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 0 8px 6px' }}>
        <LucideIcon name="sparkles" color="text/label" />
        <span style={{ ...t('Body/Strong'), color: c('text/default'), flex: 1 }}>What would you like to ask next?</span>
        <IconButton icon={<LucideIcon name="x" />} label="Close suggestions" onClick={onClose} />
      </div>
      {suggestions.map((text, i) => (
        <ButtonBase
          key={text}
          onClick={() => onPick?.(text)}
          sx={{ justifyContent: 'flex-start', gap: '12px', minHeight: 40, padding: '10px 6px', borderRadius: r('sm'), textAlign: 'left', borderTop: i ? `1px solid ${c('line/soft')}` : undefined, '&:hover': { backgroundColor: state.hover }, '&.Mui-focusVisible': focusRing }}
        >
          <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 20, height: 20, borderRadius: 4, backgroundColor: c('bg/sunken'), ...t('Small/Tooltip'), color: c('text/secondary') }}>
            {i + 1}
          </span>
          <span style={{ ...t('Small/Label'), color: c('text/default') }}>{text}</span>
        </ButtonBase>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8, padding: '12px 0 0 6px', borderTop: `1px solid ${c('line/soft')}` }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 20, height: 20, borderRadius: 4, backgroundColor: c('ai/subtle') }}>
          <BrandMark height={8} color="ai/default" aria-hidden role={undefined} aria-label={undefined} />
        </span>
        <InputBase
          value={wish}
          onChange={(e) => setWish(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && generate()}
          placeholder="Generate more, or say what you’re looking for..."
          inputProps={{ 'aria-label': 'What you’re looking for' }}
          sx={{ flex: 1, minWidth: 0, ...t('Small/Label'), color: c('text/default'), '& input': { p: 0 }, '& input::placeholder': { color: c('text/tertiary'), opacity: 1 } }}
        />
        <Button size="small" onClick={generate}>
          Generate
        </Button>
      </div>
    </section>
  );
}

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const Spinner = styled('span')({ display: 'inline-flex', animation: `${spin} 1s linear infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } });

/** Message/Working — the line the Advisor shows while it works. */
export function WorkingMessage({ label = 'Researching...' }: { label?: string }) {
  return (
    <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Spinner>
        <Icon name="progress_activity" size={16} color="ai/default" />
      </Spinner>
      <span style={{ ...t('Small/Label'), color: c('text/tertiary') }}>{label}</span>
    </div>
  );
}

/* ───────────────────────── Advisor/Permission card ───────────────────────── */

export interface PermissionCardProps {
  icon?: IconName;
  title: string;
  description: string;
  onAllowOnce?: () => void;
  onAlwaysAllow?: () => void;
  onReject?: () => void;
}

/** Advisor/Permission card — Allow once (green), Always allow in this conversation, Reject (red). */
export function PermissionCard({ icon = 'edit', title, description, onAllowOnce, onAlwaysAllow, onReject }: PermissionCardProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 12, borderRadius: 8, backgroundColor: c('bg/surface'), boxShadow: `inset 0 0 0 1px ${c('line/default')}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Icon name={icon} size={16} color="text/secondary" />
        <span style={{ ...t('Body/Strong'), color: c('text/default') }}>{title}</span>
      </div>
      <span style={{ ...t('Small/Label'), color: c('text/secondary') }}>{description}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <Button variant="success" size="small" onClick={onAllowOnce}>
          Allow once
        </Button>
        <Button variant="secondary" size="small" onClick={onAlwaysAllow}>
          Always allow in this conversation
        </Button>
        <Button variant="danger" size="small" onClick={onReject}>
          Reject
        </Button>
      </div>
    </div>
  );
}

/* ───────────────────────── Inbox ───────────────────────── */

export type InboxAvatarKind = { kind: 'advisor' } | { kind: 'person'; initials: string } | { kind: 'glyph'; icon: IconName };

/** Inbox/Avatar — the Advisor (mark on ai/subtle), a person (initials), or a system glyph. */
export function InboxAvatar(props: InboxAvatarKind) {
  const base = { width: 28, height: 28, borderRadius: 999, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 } as const;
  if (props.kind === 'advisor')
    return (
      <span style={{ ...base, backgroundColor: c('ai/subtle') }}>
        <BrandMark height={14} color="ai/default" />
      </span>
    );
  if (props.kind === 'person') return <span style={{ ...base, backgroundColor: c('bg/sunken'), ...t('Small/Group label'), color: c('text/secondary') }}>{props.initials}</span>;
  return (
    <span style={{ ...base, backgroundColor: c('bg/surface'), boxShadow: `inset 0 0 0 1px ${c('line/default')}` }}>
      <Icon name={props.icon} size={16} color="text/secondary" />
    </span>
  );
}

export interface InboxRowProps {
  avatar: InboxAvatarKind;
  title: string;
  age: string;
  preview: string;
  unread?: boolean;
  selected?: boolean;
  onClick?: () => void;
}

/** Inbox/Row — who from, what happened (bold while unread), how long ago, a one-line preview. */
export function InboxRow({ avatar, title, age, preview, unread, selected, onClick }: InboxRowProps) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-current={selected ? 'true' : undefined}
      sx={{ display: 'flex', alignItems: 'flex-start', gap: '10px', p: '10px 12px', width: '100%', textAlign: 'left', backgroundColor: c('bg/surface'), backgroundImage: selected ? stateLayer('active') : undefined, borderBottom: `1px solid ${c('line/soft')}`, '&:hover': { backgroundImage: stateLayer(selected ? 'active' : 'hover') }, '&.Mui-focusVisible': focusRing }}
    >
      <InboxAvatar {...avatar} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ ...t(unread ? 'Body/Strong' : 'Body/Default'), color: c('text/default'), flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          <span style={{ ...t('Small/Caption'), color: c('text/tertiary') }}>{age}</span>
        </span>
        <span style={{ ...t('Small/Label'), color: c('text/secondary'), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{preview}</span>
      </span>
    </ButtonBase>
  );
}
