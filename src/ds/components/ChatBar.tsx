import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import InputBase from '@mui/material/InputBase';
import Popover, { type PopoverActions } from '@mui/material/Popover';
import { keyframes, styled } from '@mui/material/styles';
import useForkRef from '@mui/material/utils/useForkRef';
import { Fragment, forwardRef, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref, type RefObject } from 'react';
import { c, focusRing, fx, r, state, t } from '../foundations/css';
import { duration, easeOut, reducedMotion } from '../foundations/motion';
import { Icon, LucideIcon } from '../icons/Icon';
import { Button, IconButton } from './Button';
import { Menu, MenuItem } from './Overlays';
import { barChatIds, expandedProjects, formatAge, historyGroup, itemKey, searchChats, type ChatBarItem } from './chatBarState';
import { useReorder } from './useReorder';

/**
 * Chat bar (Figma: Advisor bar, 2078:33377). Usage and rules: docs/chat-bar.md.
 */

const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const;

/** Fades a label out under the control that appears at the tab's trailing edge. A mask, so it works on any surface. */
const fade = 'linear-gradient(to right, #000 calc(100% - 36px), transparent calc(100% - 12px))';
const faded = { maskImage: fade, WebkitMaskImage: fade };

const labelStyle = { ...t('Small/Label strong'), color: c('text/label'), display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left' } as const;

/** 8px dot: the chat finished a turn while the user was elsewhere. The dot is the only signal: the tab doesn't pulse. */
const Indicator = () => <span className="indicator" aria-hidden style={{ display: 'block', width: 8, height: 8, borderRadius: r('round'), backgroundColor: c('ai/default'), flexShrink: 0 }} />;

const spin = keyframes`from { transform: rotate(0deg); } to { transform: rotate(360deg); }`;
const Spin = styled('span')({ display: 'inline-flex', flexShrink: 0, animation: `${spin} 1s linear infinite`, '@media (prefers-reduced-motion: reduce)': { animation: 'none' } });
/** Loading (Figma: Dec 30 deck, "AI states on chat tabs", Option 1): the Advisor is working on this chat. It gives way to the Indicator when the turn finishes. */
const Working = () => (
  <Spin aria-hidden>
    <Icon name="progress_activity" size={12} color="ai/default" />
  </Spin>
);

// Tabs share the row equally once it's full (flex 1 1 0) but never grow past their content (max-content),
// and content is capped by each label's maxWidth. So: hug when there's room, fill and truncate when there isn't.
const fillUpToContent = { minWidth: 40, maxWidth: 'max-content' } as const;

const draggable = {
  position: 'relative',
  userSelect: 'none',
  touchAction: 'pan-y',
  '&[data-dragging]': { zIndex: 1, cursor: 'grabbing', '& *': { cursor: 'grabbing' } },
} as const;

/* ───────────────────────── ChatTab ───────────────────────── */

const ChatTabRoot = styled('div', { shouldForwardProp: (p) => p !== 'active' })<{ active?: boolean }>(({ active }) => ({
  ...draggable,
  ...fillUpToContent,
  flex: '1 1 0',
  height: 28,
  borderRadius: r('sm'),
  backgroundColor: active ? state.active : 'transparent',
  '&:hover': { backgroundColor: active ? state.active : state.hover },
  '& .dismiss': { opacity: 0 },
  '&:hover .dismiss': { opacity: 1 },
  '&:has(:focus-visible) .dismiss': { opacity: 1 },
  '&:hover .label': faded,
  '&:has(:focus-visible) .label': faded,
  // No hover on touch: the open chat shows its dismiss.
  '@media (hover: none)': active ? { '& .dismiss': { opacity: 1 }, '& .label': faded } : { '& .dismiss': { pointerEvents: 'none' } },
}));

export interface ChatTabProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'onSelect'> {
  title: string;
  /** This chat's window is open. */
  active?: boolean;
  /** Show Indicator: finished a turn while the user was elsewhere. */
  unread?: boolean;
  /** The Advisor is working on this chat: shows the loading icon. */
  busy?: boolean;
  onSelect?: () => void;
  /** Hides the chat from the bar. It isn't deleted. */
  onDismiss?: () => void;
  /** Alt + Left / Right on the focused tab. */
  onMove?: (step: -1 | 1) => void;
}

/** ChatTab — one chat on the bar. 28px, hugs its title up to 150px, then truncates. */
export const ChatTab = forwardRef<HTMLDivElement, ChatTabProps>(function ChatTab({ title, active, unread, busy, onSelect, onDismiss, onMove, ...rest }, ref) {
  return (
    <ChatTabRoot ref={ref} active={active} {...rest}>
      <ButtonBase
        data-chat-bar-stop
        aria-pressed={!!active}
        aria-label={busy ? `${title}, working` : unread ? `${title}, new reply` : title}
        aria-keyshortcuts={onMove ? 'Delete Alt+ArrowLeft Alt+ArrowRight' : 'Delete'}
        title={title}
        onClick={onSelect}
        onKeyDown={(e) => tabKeys(e, onMove, onDismiss)}
        sx={{ width: '100%', height: '100%', gap: '6px', justifyContent: 'flex-start', padding: '0 12px 0 10px', borderRadius: r('sm'), '&.Mui-focusVisible': focusRing }}
      >
        {busy ? <Working /> : unread ? <Indicator /> : null}
        <span className="label" style={{ ...labelStyle, flex: 1, minWidth: 0, maxWidth: busy || unread ? 114 : 128 }}>
          {title}
        </span>
      </ButtonBase>
      <ButtonBase
        className="dismiss"
        aria-label={`Hide ${title}`}
        title="Hide"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onDismiss}
        sx={{ position: 'absolute', right: 6, top: 6, width: 16, height: 16, borderRadius: r('xs'), color: c('text/muted'), '&::after': { content: '""', position: 'absolute', inset: '-6px' }, '&:hover': { color: c('text/default') }, '&.Mui-focusVisible': focusRing }}
      >
        <LucideIcon name="x" size={16} />
      </ButtonBase>
    </ChatTabRoot>
  );
});

function tabKeys(e: KeyboardEvent, onMove?: (step: -1 | 1) => void, onDismiss?: () => void) {
  if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    // Also stops Alt + Left from going back in the browser.
    e.preventDefault();
    onMove?.(e.key === 'ArrowLeft' ? -1 : 1);
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && onDismiss) {
    e.preventDefault();
    onDismiss();
  }
}

/* ───────────────────────── ProjectTab ───────────────────────── */

const ProjectTabRoot = styled('div', { shouldForwardProp: (p) => p !== 'expanded' && p !== 'weight' })<{ expanded?: boolean; weight: number }>(({ expanded, weight }) => ({
  ...draggable,
  ...fillUpToContent,
  flex: `${weight} 1 0`,
  display: 'flex',
  alignItems: 'center',
  border: `1px solid ${c('accent/border')}`,
  ...(expanded
    ? { height: 34, gap: 12, padding: '0 2px 0 10px', borderRadius: r('md'), minWidth: 48 + (weight - 1) * 46 }
    : {
        height: 28,
        borderRadius: r('sm'),
        '&:hover': { backgroundColor: state.hover },
        '& .count': { opacity: 0 },
        '&:hover .count': { opacity: 1 },
        '&:has(:focus-visible) .count': { opacity: 1 },
        '&:hover .label': faded,
        '&:has(:focus-visible) .label': faded,
      }),
}));

export interface ChatBarProjectTabProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onToggle'> {
  name: string;
  /** Chats of this project that are on the bar. Shown on hover while collapsed. */
  count: number;
  expanded?: boolean;
  /** One of its chats is open, so it can't be collapsed. */
  locked?: boolean;
  /** A chat inside has a new reply. Replaces the folder icon while collapsed; expanded, the ChatTab shows it. */
  unread?: boolean;
  /** The Advisor is working on a chat inside. Replaces the folder icon while collapsed; expanded, the ChatTab shows it. */
  busy?: boolean;
  onToggle?: () => void;
  onMove?: (step: -1 | 1) => void;
  /** The project's ChatTabs, shown while expanded. */
  children?: ReactNode;
  chatsRef?: Ref<HTMLDivElement>;
}

/** Eases the tab between its collapsed and expanded sizes. Real layout, so its neighbours move along with it. */
function useExpandMotion(expanded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef({ expanded, width: 0, height: 0 });
  const motion = useRef<Animation>();
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const running = motion.current?.playState === 'running';
    const now = () => ({ expanded, width: el.offsetWidth, height: el.offsetHeight });
    if (last.current.expanded === expanded) {
      if (!running) last.current = now();
      return;
    }
    // Interrupted: carry on from the size on screen.
    const from = running ? now() : last.current;
    motion.current?.cancel();
    const to = now();
    last.current = to;
    if (!el.animate || reducedMotion()) return;
    const size = (x: typeof to) => ({ minWidth: `${x.width}px`, maxWidth: `${x.width}px`, height: `${x.height}px`, overflow: 'clip' });
    const timing = { duration: duration.move, easing: easeOut };
    motion.current = el.animate([size(from), size(to)], timing);
    if (expanded) el.querySelector('[role=group]')?.animate([{ opacity: 0 }, { opacity: 1 }], timing);
  });
  return ref;
}

/** ProjectTab (ChatBarProjectTab here: the workspace already has a ProjectTab) — groups the chats that belong to a project, even when there's only one. Collapsed 28px, expanded 34px around its ChatTabs. */
export const ChatBarProjectTab = forwardRef<HTMLDivElement, ChatBarProjectTabProps>(function ChatBarProjectTab({ name, count, expanded, locked, unread, busy, onToggle, onMove, children, chatsRef, ...rest }, ref) {
  const showWorking = busy && !expanded;
  const chats = `${count} ${count === 1 ? 'chat' : 'chats'}`;
  const showDot = unread && !expanded;
  const rootRef = useForkRef(ref, useExpandMotion(!!expanded));
  return (
    <ProjectTabRoot ref={rootRef} expanded={expanded} weight={expanded ? count + 1 : 1} {...rest}>
      <ButtonBase
        data-chat-bar-stop
        aria-expanded={!!expanded}
        aria-disabled={locked || undefined}
        aria-label={`Project ${name}, ${chats}${showWorking ? ', working' : showDot ? ', new reply' : ''}`}
        aria-keyshortcuts={onMove ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined}
        title={name}
        onClick={locked ? undefined : onToggle}
        onKeyDown={(e) => tabKeys(e, onMove)}
        sx={{ height: expanded ? 28 : '100%', minWidth: expanded ? 28 : 0, justifyContent: 'flex-start', borderRadius: '3px', '&.Mui-focusVisible': focusRing, ...(locked ? { cursor: 'default' } : null), ...(expanded ? { gap: '12px', flexShrink: 1 } : { gap: '6px', width: '100%', padding: '0 12px 0 10px' }) }}
      >
        {showWorking ? <Working /> : showDot ? <Indicator /> : <LucideIcon name={expanded ? 'folder-open' : 'folder'} size={16} color="text/label" />}
        <span className="label" style={{ ...labelStyle, minWidth: 0, maxWidth: expanded ? 80 : showDot ? 112 : 104 }}>
          {name}
        </span>
      </ButtonBase>
      {expanded ? (
        <div ref={chatsRef} role="group" aria-label={`Chats in ${name}`} style={{ display: 'flex', gap: 6, flex: `${count} 1 0`, minWidth: count * 46 - 6, maxWidth: 'max-content' }}>
          {children}
        </div>
      ) : (
        <span className="count" aria-hidden style={{ position: 'absolute', right: 4, top: 5, minWidth: 16, height: 16, padding: '0 4px', borderRadius: r('sm'), display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: state.active, ...t('Small/Label strong'), fontSize: 10, lineHeight: '12px', color: c('text/default'), pointerEvents: 'none' }}>
          {count}
        </span>
      )}
    </ProjectTabRoot>
  );
});

/* ───────────────────────── Chat history ───────────────────────── */

export interface ChatSummary {
  id: string;
  title: string;
  /** Last activity, in ms. */
  updatedAt: number;
  unread?: boolean;
  /** The Advisor is working on it. */
  busy?: boolean;
}

export interface ChatHistoryProps {
  /** Every chat, on the bar or not. Sorted here, newest first. */
  chats: ChatSummary[];
  currentId?: string | null;
  /** Chats on the bar. */
  barIds?: string[];
  onSelect?: (id: string) => void;
  /** Puts the cursor in the search field. On when it opens as an overlay. */
  autoFocus?: boolean;
  /** The list changed height, so an overlay can re-anchor. */
  onResize?: () => void;
}

/** Chat history — every chat by age, including the ones hidden from the bar. The header is a search field: typing turns the groups into one list of matches. */
export function ChatHistory({ chats, currentId, barIds = [], onSelect, autoFocus, onResize }: ChatHistoryProps) {
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const searching = query.trim() !== '';
  const results = searchChats([...chats].sort((a, b) => b.updatedAt - a.updatedAt), query);
  const divider = `1px solid ${c('line/default')}`;

  useLayoutEffect(() => onResize?.(), [results.length, searching]);

  const move = (to: number) => {
    setActive(to);
    listRef.current?.querySelector(`[data-index="${to}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing || !results.length) return;
    if (e.key === 'ArrowDown') move((active + 1) % results.length);
    else if (e.key === 'ArrowUp') move((active - 1 + results.length) % results.length);
    else if (e.key === 'Enter') onSelect?.(results[active].id);
    else return;
    e.preventDefault();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <InputBase
        autoFocus={autoFocus}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          listRef.current?.scrollTo(0, 0);
        }}
        onKeyDown={onKeyDown}
        placeholder="Chat history"
        inputProps={{ role: 'combobox', 'aria-label': 'Search chat history', 'aria-expanded': true, 'aria-controls': listId, 'aria-autocomplete': 'list', 'aria-activedescendant': results.length ? `${listId}-${active}` : undefined }}
        sx={{ ...t('Body/Default'), height: 36, flexShrink: 0, px: '14px', color: c('text/default'), caretColor: c('ai/default'), borderBottom: divider, '& input': { p: 0, height: '100%' }, '& input::placeholder': { color: c('text/secondary'), opacity: 1 } }}
      />
      <div ref={listRef} id={listId} role="listbox" aria-label="Chats" style={{ overflowY: 'auto', minHeight: 0, padding: searching ? '6px 0' : '0 0 6px' }}>
        {results.map((chat, i) => {
          const group = historyGroup(chat.updatedAt, now);
          const first = !searching && (i === 0 || historyGroup(results[i - 1].updatedAt, now) !== group);
          const place = chat.id === currentId ? 'Current' : barIds.includes(chat.id) ? 'Chat bar' : null;
          return (
            <Fragment key={chat.id}>
              {first ? (
                <div role="presentation" style={{ ...t('Small/Label strong'), color: c('text/secondary'), padding: i ? '13px 14px 8px' : '8px 14px', ...(i ? { marginTop: 6, borderTop: divider } : {}) }}>{group}</div>
              ) : null}
              <div
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                // Keeps the cursor in the search field.
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => i !== active && setActive(i)}
                onClick={() => onSelect?.(chat.id)}
                style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, height: 32, margin: '0 6px', padding: '0 12px 0 32px', borderRadius: r('lg'), cursor: 'pointer', backgroundColor: i === active ? state.hover : undefined }}
              >
                {chat.unread ? (
                  <span style={{ position: 'absolute', left: 12 }}>
                    <Indicator />
                    <span style={srOnly}>New reply:</span>
                  </span>
                ) : null}
                <span title={chat.title} style={{ ...t('Body/Default'), color: c('text/default'), flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.title}</span>
                {place ? <span style={{ ...t('Body/Default'), color: c('text/tertiary'), whiteSpace: 'nowrap' }}>{place}</span> : null}
                <span style={{ ...t('Body/Default'), color: c('text/tertiary'), minWidth: 36, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{formatAge(chat.updatedAt, now)}</span>
              </div>
            </Fragment>
          );
        })}
      </div>
      {results.length ? null : (
        <span role="status" style={{ ...t('Body/Default'), color: c('text/tertiary'), padding: '2px 14px 14px' }}>{searching ? 'No chats match your search.' : 'No chats yet.'}</span>
      )}
    </div>
  );
}

/* ───────────────────────── Chat bar ───────────────────────── */

export interface ChatBarProps {
  items: ChatBarItem[];
  /** Every chat, including hidden ones: the bar looks titles up here and Chat history lists them all. */
  chats: ChatSummary[];
  projects?: { id: string; name: string }[];
  currentId: string | null;
  openProjectId?: string | null;
  /** A tab was pressed. Pressing the open chat's tab is up to you; the home screen minimizes it. */
  onSelect: (id: string) => void;
  onDismiss: (id: string) => void;
  /** Opens an unsent chat. Add it to `chats` and `items` only when its first message is sent. */
  onNewChat: () => void;
  /** The unsent chat is open: New Chat shows as active, since the chat has no tab yet. */
  newChatOpen?: boolean;
  onHistorySelect: (id: string) => void;
  onToggleProject?: (id: string) => void;
  /** New order as itemKey values. */
  onReorder?: (keys: string[]) => void;
  onReorderProject?: (projectId: string, chatIds: string[]) => void;
  /** Right-click menu of a chat tab (Figma 2517:48062). An item without its handler is disabled. Close chat is onDismiss. */
  onMoveToProject?: (chatId: string, projectId: string) => void;
  onRemoveFromProject?: (chatId: string) => void;
  /** Right-click menu of a group (project) tab. Collapse group is onToggleProject. */
  onNewChatInProject?: (projectId: string) => void;
  onCloseProject?: (projectId: string) => void;
}

/** A tab added to the bar grows into place, so the ones before it move over instead of jumping. */
function useTabArrival(bar: RefObject<HTMLElement>, items: ChatBarItem[], expanded: string[]) {
  const inside = items.flatMap((x) => (x.type === 'project' && expanded.includes(x.id) ? x.chatIds.map((id) => ({ id, project: x.id })) : []));
  const last = useRef({ keys: items.map(itemKey), inside, expanded });
  useLayoutEffect(() => {
    const before = last.current;
    const keys = items.map(itemKey);
    last.current = { keys, inside, expanded };
    if (reducedMotion()) return;
    const added = keys.filter((x) => !before.keys.includes(x));
    // A ProjectTab that has just expanded already animates, with its chats.
    for (const { id, project } of inside) {
      if (before.expanded.includes(project) && !added.includes(`project:${project}`) && !before.inside.some((x) => x.id === id)) added.push(id);
    }
    for (const key of added) {
      const el = bar.current?.querySelector<HTMLElement>(`[data-reorder-key="${CSS.escape(key)}"]`);
      if (!el) continue;
      const width = `${el.offsetWidth}px`;
      el.animate(
        [
          { minWidth: 0, maxWidth: 0, marginLeft: '-6px', opacity: 0, overflow: 'clip' },
          { minWidth: width, maxWidth: width, marginLeft: 0, opacity: 1, overflow: 'clip' },
        ],
        { duration: duration.move, easing: easeOut },
      );
    }
  });
}

/** ChatBar — the 40px strip under the page: ProjectTabs and ChatTabs, New Chat, Chat history. */
export function ChatBar({ items, chats, projects = [], currentId, openProjectId, onSelect, onDismiss, onNewChat, newChatOpen = false, onHistorySelect, onToggleProject, onReorder, onReorderProject, onMoveToProject, onRemoveFromProject, onNewChatInProject, onCloseProject }: ChatBarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const [historyAnchor, setHistoryAnchor] = useState<HTMLElement | null>(null);
  const popover = useRef<PopoverActions>(null);
  const [announcement, setAnnouncement] = useState('');
  /** The right-click menu: which tab, and where the pointer was. It keeps its place while it closes. */
  const [menu, setMenu] = useState<{ type: 'chat' | 'project'; id: string; x: number; y: number; open: boolean } | null>(null);
  const [moveAnchor, setMoveAnchor] = useState<HTMLElement | null>(null);
  const openMenu = (type: 'chat' | 'project', id: string) => (e: MouseEvent) => {
    e.preventDefault();
    // A chat tab inside a group: its own menu, not the group's.
    e.stopPropagation();
    setMenu({ type, id, x: e.clientX, y: e.clientY, open: true });
  };
  const closeMenu = () => {
    setMoveAnchor(null);
    setMenu((m) => m && { ...m, open: false });
  };
  const { rowRef, itemProps, moveBy } = useReorder(items.map(itemKey), onReorder);
  const chatById = (id: string) => chats.find((x) => x.id === id);
  const expanded = expandedProjects({ items, currentId: currentId ?? null, openProjectId: openProjectId ?? null });
  useTabArrival(barRef, items, expanded);
  const menuProjectOf = (chatId: string) => items.find((x) => x.type === 'project' && x.chatIds.includes(chatId))?.id;
  const menuChatProject = menu?.type === 'chat' ? menuProjectOf(menu.id) : undefined;
  const otherProjects = projects.filter((x) => x.id !== menuChatProject);
  const menuPlace = { anchorReference: 'anchorPosition', anchorPosition: menu ? { top: menu.y, left: menu.x } : undefined, transformOrigin: { vertical: 'bottom', horizontal: 'left' } } as const;

  /** Hiding a tab removes the focused element, so focus moves to its neighbour, or to New Chat. */
  const dismiss = (id: string) => {
    const stops = () => [...(barRef.current?.querySelectorAll<HTMLElement>('[data-chat-bar-stop]') ?? [])];
    const index = stops().findIndex((el) => el.closest(`[data-chat-id="${CSS.escape(id)}"]`));
    onDismiss(id);
    window.setTimeout(() => {
      const left = stops();
      (left[Math.min(index, left.length - 1)] ?? barRef.current?.querySelector<HTMLElement>('[data-new-chat]'))?.focus();
    });
  };

  /** Reordering re-inserts the node, which can drop focus. */
  const moved = (label: string, position: number | null, count: number) => {
    if (!position) return;
    const el = document.activeElement as HTMLElement | null;
    window.setTimeout(() => el?.focus());
    setAnnouncement(`${label} moved to position ${position} of ${count}`);
  };

  return (
    <div ref={barRef} role="group" aria-label="Chat bar" style={{ display: 'flex', alignItems: 'center', gap: 6, height: 40, flexShrink: 0, padding: '0 8px' }}>
      <div ref={rowRef} role="group" aria-label="Open chats" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, flex: 1, minWidth: 0 }}>
        {items.map((item) => {
          const key = itemKey(item);
          if (item.type === 'chat') {
            const chat = chatById(item.id);
            if (!chat) return null;
            return (
              <ChatTab
                key={key}
                data-chat-id={chat.id}
                {...itemProps(key)}
                title={chat.title}
                active={chat.id === currentId}
                unread={chat.unread}
                busy={chat.busy}
                onSelect={() => onSelect(chat.id)}
                onDismiss={() => dismiss(chat.id)}
                onMove={onReorder ? (step) => moved(chat.title, moveBy(key, step), items.length) : undefined}
                onContextMenu={openMenu('chat', chat.id)}
              />
            );
          }
          const project = projects.find((x) => x.id === item.id);
          if (!project) return null;
          return (
            <ProjectGroup
              key={key}
              {...itemProps(key)}
              name={project.name}
              chats={item.chatIds.flatMap((id) => chatById(id) ?? [])}
              expanded={expanded.includes(project.id)}
              currentId={currentId}
              onToggle={() => onToggleProject?.(project.id)}
              onMove={onReorder ? (step) => moved(project.name, moveBy(key, step), items.length) : undefined}
              onSelect={onSelect}
              onDismiss={dismiss}
              onReorder={onReorderProject ? (ids) => onReorderProject(project.id, ids) : undefined}
              onMoved={moved}
              onContextMenu={openMenu('project', project.id)}
              onChatMenu={(id, e) => openMenu('chat', id)(e)}
            />
          );
        })}
      </div>
      <Button data-new-chat variant="text" size="small" startIcon={<LucideIcon name="message-square-plus" />} active={newChatOpen} onClick={onNewChat} sx={{ flexShrink: 0 }}>
        New Chat
      </Button>
      <IconButton
        icon={<LucideIcon name="rotate-ccw-clock" />}
        label="Chat history"
        aria-haspopup="dialog"
        aria-expanded={!!historyAnchor}
        active={!!historyAnchor}
        onClick={(e) => setHistoryAnchor(e.currentTarget)}
      />
      <Popover
        action={popover}
        open={!!historyAnchor}
        anchorEl={historyAnchor}
        onClose={() => setHistoryAnchor(null)}
        anchorOrigin={{ vertical: -8, horizontal: 'right' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        marginThreshold={8}
        slotProps={{ paper: { sx: { width: 384, maxWidth: 'calc(100vw - 16px)', maxHeight: 'min(720px, calc(100vh - 64px))', display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: c('bg/raised'), borderRadius: r('lg'), boxShadow: `${fx('Elevation/2 Menu')}, 0 0 0 1px ${c('line/default')}` } } }}
      >
        <ChatHistory
          autoFocus
          // It hangs from its bottom edge, so it has to move when search shortens it.
          onResize={() => popover.current?.updatePosition()}
          chats={chats}
          currentId={currentId}
          barIds={barChatIds(items)}
          onSelect={(id) => {
            setHistoryAnchor(null);
            onHistorySelect(id);
          }}
        />
      </Popover>
      {/* Right-click menus. They open upward: the bar is at the bottom of the page. */}
      <Menu open={menu?.type === 'chat' && menu.open} onClose={closeMenu} {...menuPlace}>
        <MenuItem endIcon="chevron_right" aria-haspopup="menu" aria-expanded={!!moveAnchor} disabled={!onMoveToProject || !otherProjects.length} onClick={(e) => setMoveAnchor(e.currentTarget)}>
          Move to group
        </MenuItem>
        <MenuItem
          disabled={!onRemoveFromProject || !menuChatProject}
          onClick={() => {
            closeMenu();
            if (menu) onRemoveFromProject?.(menu.id);
          }}
        >
          Remove from group
        </MenuItem>
        <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} />
        <MenuItem
          danger
          onClick={() => {
            closeMenu();
            if (menu) dismiss(menu.id);
          }}
        >
          Close chat
        </MenuItem>
      </Menu>
      <Menu anchorEl={moveAnchor} open={!!moveAnchor && !!menu?.open} onClose={() => setMoveAnchor(null)} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }} PaperProps={{ sx: { mt: 0, ml: 0.5, maxWidth: 320, maxHeight: 320 } }}>
        {otherProjects.map((x) => (
          <MenuItem
            key={x.id}
            onClick={() => {
              closeMenu();
              if (menu) onMoveToProject?.(menu.id, x.id);
            }}
          >
            {x.name}
          </MenuItem>
        ))}
      </Menu>
      <Menu open={menu?.type === 'project' && menu.open} onClose={closeMenu} {...menuPlace}>
        {/* A group can't collapse while one of its chats is open. */}
        <MenuItem
          disabled={!onToggleProject || (!!menu && !!currentId && menuProjectOf(currentId) === menu.id)}
          onClick={() => {
            closeMenu();
            if (menu) onToggleProject?.(menu.id);
          }}
        >
          {menu && expanded.includes(menu.id) ? 'Collapse group' : 'Expand group'}
        </MenuItem>
        <MenuItem
          disabled={!onNewChatInProject}
          onClick={() => {
            closeMenu();
            if (menu) onNewChatInProject?.(menu.id);
          }}
        >
          New chat in group
        </MenuItem>
        <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} />
        <MenuItem
          danger
          disabled={!onCloseProject}
          onClick={() => {
            closeMenu();
            if (menu) onCloseProject?.(menu.id);
          }}
        >
          Close group
        </MenuItem>
      </Menu>
      <span aria-live="polite" style={srOnly}>
        {announcement}
      </span>
    </div>
  );
}

interface ProjectGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect' | 'onToggle'> {
  name: string;
  chats: ChatSummary[];
  expanded: boolean;
  currentId: string | null;
  onToggle: () => void;
  onMove?: (step: -1 | 1) => void;
  onSelect: (id: string) => void;
  onDismiss: (id: string) => void;
  onReorder?: (ids: string[]) => void;
  onMoved: (label: string, position: number | null, count: number) => void;
  onChatMenu: (id: string, e: MouseEvent) => void;
}

/** A ProjectTab with its own reorder row, so its chats can't be dragged out. */
function ProjectGroup({ name, chats, expanded, currentId, onToggle, onMove, onSelect, onDismiss, onReorder, onMoved, onChatMenu, ...rest }: ProjectGroupProps) {
  const { rowRef, itemProps, moveBy } = useReorder(chats.map((x) => x.id), onReorder);
  return (
    <ChatBarProjectTab {...rest} locked={chats.some((x) => x.id === currentId)} chatsRef={rowRef} name={name} count={chats.length} expanded={expanded} unread={chats.some((x) => x.unread)} busy={chats.some((x) => x.busy)} onToggle={onToggle} onMove={onMove}>
      {chats.map((chat) => (
        <ChatTab
          key={chat.id}
          data-chat-id={chat.id}
          {...itemProps(chat.id)}
          title={chat.title}
          active={chat.id === currentId}
          unread={chat.unread}
          busy={chat.busy}
          onSelect={() => onSelect(chat.id)}
          onDismiss={() => onDismiss(chat.id)}
          onMove={onReorder ? (step) => onMoved(chat.title, moveBy(chat.id, step), chats.length) : undefined}
          onContextMenu={(e) => onChatMenu(chat.id, e)}
        />
      ))}
    </ChatBarProjectTab>
  );
}
