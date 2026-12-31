import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import Popover from '@mui/material/Popover';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AdvisorComposer,
  ChatBar,
  ChatHistory,
  Dialog,
  Icon,
  IconButton,
  Input,
  Menu,
  MenuItem,
  Sidebar,
  UserMessage,
  WorkingMessage,
  c,
  focusRing,
  fx,
  hideChat,
  hideProject,
  moveChatToProject,
  removeChatFromProject,
  minimizeChat,
  newChatProject,
  barChatIds,
  openChat,
  showChatTab,
  r,
  state,
  reorderItems,
  reorderProjectChats,
  t,
  toggleProject,
  type ChatBarState,
  type Effort,
  type SidebarDestination,
} from '../ds';
import { AdvisorAnswer, ChatPanel, TAKEOVER_MS, emptyDraft, type ChatDraft, type ChatPanelMotion } from './ChatPanel';
import { printChat, useAboveTab, useChatPosition } from './chatWindow';
import { InboxPage } from './InboxPage';
import { MyWorkPage } from './MyWorkPage';
import { ProjectsPage } from './ProjectsPage';
import outlineUrl from './praxi-outline.svg';

/**
 * Home (Figma: Core Navigation UX → Advisor - Exploration 1, 2259:45030), built from Praxi DS components.
 * The page is one conversation: its title and menu in the header, and until the first message, a greeting over the prompt box.
 * It starts as an empty "New chat"; the first message names it.
 * The inset panel and the chat panel are this screen's own: they aren't on Figma's Components page yet.
 * One sample project shows how project chats sit on the chat bar. A new chat only exists once its first message is sent.
 * Behaviour is local sandbox state: no Advisor backend is connected.
 */

interface Message {
  id: string;
  role: 'user' | 'advisor';
  text: string;
}
interface Conversation {
  id: string;
  title: string;
  group: 'Today' | 'Yesterday' | 'Earlier';
  messages: Message[];
}
/** A chat in the chat panel, reached from the chat bar and Chat history. */
interface Chat {
  id: string;
  title: string;
  updatedAt: number;
  unread?: boolean;
  /** Set when the chat is owned by a project; without it, it's a general chat. */
  projectId?: string;
  messages: Message[];
}

const PANEL_GAP = 12;
const SIDEBAR_WIDTH = 420;
const WINDOW_WIDTH = 400;
/** Narrowest the page may get before the chat panel floats over it instead. */
const MAIN_MIN = 340;

const REPLY_MS = 1200;
const uid = () => Math.random().toString(36).slice(2, 9);
/** Labels follow the Home design; ids are the app's existing destinations. "Sandbox" is sample workspace data. */
const destinations: SidebarDestination[] = [
  { id: 'advisor', label: 'Home', icon: 'lucide/house' },
  { id: 'library', label: 'Library', icon: 'lucide/book-open' },
  { id: 'inbox', label: 'Inbox', icon: 'lucide/inbox', count: 3 },
  { id: 'my-work', label: 'My Work', icon: 'fact_check' },
  { id: 'triage', label: 'Triage', icon: 'move_to_inbox' },
  {
    id: 'repository',
    label: 'Repository',
    icon: 'lucide/shield-check',
    divider: true,
    children: [
      { id: 'repository/overview', label: 'Overview' },
      { id: 'repository/legal', label: 'Legal' },
      { id: 'repository/finance', label: 'Finance' },
    ],
  },
  { id: 'reporting', label: 'Reporting', icon: 'lucide/chart-no-axes-column' },
  {
    id: 'workspaces/sandbox',
    label: 'Sandbox',
    icon: 'lucide/folder',
    group: 'Workspaces',
    divider: true,
    children: [
      { id: 'workspaces/sandbox/overview', label: 'Overview' },
      { id: 'workspaces/sandbox/flags', label: 'Flags' },
      { id: 'workspaces/sandbox/projects', label: 'Projects' },
      { id: 'workspaces/sandbox/agents', label: 'Agents' },
    ],
  },
];
const SANDBOX_REPLY = 'This is the DS sandbox, so no Advisor is connected. Your message and the composer state (Auto, effort, attachments) are kept locally to test the components.';

const sampleProjects = [
  { id: 'lease', name: 'Lease review 2026' },
  { id: 'revenue', name: 'Revenue contracts' },
];

/** Sample chats, so the bar and Chat history have something to show. */
function sampleChats(): Chat[] {
  const day = 86_400_000;
  const chat = (id: string, title: string, age: number, unread?: boolean, projectId?: string): Chat => ({
    id,
    title,
    updatedAt: Date.now() - age,
    unread,
    projectId,
    messages: [
      { id: `${id}-1`, role: 'user', text: title },
      { id: `${id}-2`, role: 'advisor', text: SANDBOX_REPLY },
    ],
  });
  return [
    chat('p1', 'Purchase option classification', 20 * 60_000, false, 'lease'),
    chat('p2', 'Discount rate for the Austin lease', 2 * 3_600_000, true, 'lease'),
    chat('p3', 'Short-term lease exemption', 16 * day, false, 'lease'),
    chat('s1', 'Let’s chat about something new', 35 * 60_000),
    chat('s2', 'Revenue timing for annual plans', 36 * 60_000, true),
    chat('s3', 'Principal or agent in a resale contract', 3 * 3_600_000),
    chat('s4', 'Capitalised software costs', 15 * day, true),
    chat('s5', 'Segment reporting changes', 15 * day),
    chat('s6', 'Discount rate support', 25 * day),
    chat('s7', 'Year-end checklist', 30 * day),
    chat('s8', 'Materiality for the quarter', 130 * day),
  ];
}
const initialBar: ChatBarState = {
  items: [{ type: 'project', id: 'lease', chatIds: ['p2', 'p1'] }, ...['s3', 's2', 's1'].map((id) => ({ type: 'chat' as const, id }))],
  currentId: null,
  openProjectId: 'lease',
};

/** What a conversation is called until its first message names it. */
const UNTITLED = 'New chat';
/** Sidebar destinations that have a page here. The rest aren't built yet, so pressing them changes nothing. */
const HOME = 'advisor';
const PROJECTS = 'workspaces/sandbox/projects';
const INBOX = 'inbox';
const MY_WORK = 'my-work';
const PAGES = [HOME, PROJECTS, INBOX, MY_WORK];
/** Sample signed-in user: the sidebar account and the greeting. */
const ACCOUNT = { name: 'Erickson', organization: 'smoke-tests' };
function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function AdvisorScreen({ onNavigate }: { onNavigate?: (id: string) => void }) {
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [navCurrent, setNavCurrent] = useState(HOME);
  const [conversations, setConversations] = useState<Conversation[]>([
    { id: 'c1', title: '', group: 'Today', messages: [] },
  ]);
  /** The project picked for the page's conversation, until its first message. */
  const [homeProjectId, setHomeProjectId] = useState<string | undefined>();
  const [currentId, setCurrentId] = useState('c1');
  const [draft, setDraft] = useState('');
  const [auto, setAuto] = useState(false);
  const [effort, setEffort] = useState<Effort>('standard');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  // The chat bar decides what is visible; hiding a chat leaves it in `chats`. bar.currentId is the chat in the panel.
  const [chats, setChats] = useState(sampleChats);
  const [bar, setBar] = useState(initialBar);
  const [projects, setProjects] = useState(sampleProjects);
  /** The name being typed in Create new project, while its dialog is open. */
  const [newProject, setNewProject] = useState<string | null>(null);
  /** Where Create new project was opened from: the page's prompt box, or an unsent chat (by id). The new project is picked there. */
  const [newProjectFor, setNewProjectFor] = useState<string>(HOME);
  const barState = useRef(bar);
  const chatsState = useRef(chats);
  chatsState.current = chats;
  barState.current = bar;
  const [position, setPosition] = useChatPosition();
  const [fullScreen, setFullScreen] = useState(false);
  /** Unread Inbox items, for the count in the sidebar. */
  const [inboxUnread, setInboxUnread] = useState(3);
  /** How the chat that is showing arrived, and those it slid over. More than one when New Chat is pressed again mid-slide. */
  const [arrival, setArrival] = useState<{ id: string; motion: ChatPanelMotion } | null>(null);
  const [leavingIds, setLeavingIds] = useState<string[]>([]);
  const [chatMenu, setChatMenu] = useState<HTMLElement | null>(null);
  const [chatDialog, setChatDialog] = useState<{ kind: 'rename' | 'delete' | 'questions' | 'knowledge' | 'feedback'; id: string } | null>(null);
  const [feedback, setFeedback] = useState('');
  const [chatName, setChatName] = useState('');
  const [drafts, setDrafts] = useState<Record<string, ChatDraft>>({});
  /** The chat New Chat is preparing. It isn't in `chats` or on the bar until it's sent; closed, it keeps what was typed. */
  const [unsent, setUnsent] = useState<{ id: string; open: boolean } | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  const [titleMenu, setTitleMenu] = useState<HTMLElement | null>(null);
  const [homeMenu, setHomeMenu] = useState<HTMLElement | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const threadEnd = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);

  const current = conversations.find((x) => x.id === currentId) ?? conversations[0];
  const busy = !!current && busyIds.includes(current.id);
  const hasMessages = !!current && current.messages.length > 0;

  useEffect(() => { threadEnd.current?.scrollIntoView({ block: 'end' }); }, [current?.messages.length, busy]);

  const composing = !!unsent?.open;
  const shownChat: Chat | undefined = unsent?.open ? { id: unsent.id, title: 'New Chat', updatedAt: 0, messages: [] } : chats.find((x) => x.id === bar.currentId);
  const pageWidth = rowWidth;
  const canPin = pageWidth - PANEL_GAP - SIDEBAR_WIDTH >= MAIN_MIN;
  const panelView = fullScreen ? 'full' : position === 'side' && canPin ? 'side' : 'docked';

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const measure = () => setRowWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { windowRef, hold: holdWindow } = useAboveTab(shownChat && panelView === 'docked' ? shownChat.id : null, composing, rowRef, barRef);
  const leavingChats = leavingIds.flatMap((id) => chats.find((x) => x.id === id && id !== shownChat?.id) ?? []);
  const dialogConversation = conversations.find((x) => x.id === chatDialog?.id);
  const dialogChat: Pick<Chat, 'title' | 'messages' | 'projectId'> | undefined = chats.find((x) => x.id === chatDialog?.id) ?? (dialogConversation && { ...dialogConversation, projectId: homeProjectId });

  // preventScroll: the chat may still be sliding in from below.
  const focusChat = () => window.setTimeout(() => rowRef.current?.querySelector<HTMLElement>('section[aria-label^="Chat:"]:not([inert]) textarea[aria-label="Request"]')?.focus({ preventScroll: true }));
  const focusTab = (id: string) => window.setTimeout(() => barRef.current?.querySelector<HTMLElement>(`[data-chat-id="${id}"] [data-chat-bar-stop], [data-new-chat]`)?.focus());

  const showChat = (id: string, motion: ChatPanelMotion = panelView === 'docked' ? 'rise' : 'fade') => {
    if (id !== bar.currentId) setArrival({ id, motion });
    setUnsent((x) => x && { ...x, open: false });
    setBar((b) => openChat(b, { id, projectId: chats.find((x) => x.id === id)?.projectId }));
    setChats((all) => all.map((x) => (x.id === id && x.unread ? { ...x, unread: false } : x)));
    focusChat();
  };
  /**
   * Opens an unsent chat where the user keeps their chats; in the sidebar it visibly slides over the chat that was there. Pressed again, it closes.
   * Started inside a project, it has that project picked. If there's one with something in it already, that one comes back.
   */
  const newChat = () => {
    if (composing) return minimize();
    const kept = unsent && drafts[unsent.id];
    const id = kept && (kept.text.trim() || kept.attachments.length) ? unsent.id : uid();
    if (id !== unsent?.id) {
      const projectId = newChatProject(bar, (x) => chats.find((y) => y.id === x)?.projectId);
      setDrafts((all) => ({ ...all, [id]: { ...emptyDraft, projectId } }));
    }
    const slides = !!shownChat && panelView !== 'docked';
    if (slides) {
      setLeavingIds((ids) => [...ids.filter((x) => x !== shownChat.id), shownChat.id]);
      window.setTimeout(() => setLeavingIds((ids) => ids.filter((x) => x !== shownChat.id)), TAKEOVER_MS);
    }
    setArrival({ id, motion: slides ? 'takeover' : panelView === 'docked' ? 'rise' : 'fade' });
    setUnsent({ id, open: true });
    setBar(minimizeChat);
    focusChat();
  };
  /** New chat in group: an unsent chat with that group already picked. */
  const newChatIn = (projectId: string) => {
    const id = uid();
    setDrafts((all) => ({ ...all, [id]: { ...emptyDraft, projectId } }));
    setArrival({ id, motion: panelView === 'docked' ? 'rise' : 'fade' });
    setUnsent({ id, open: true });
    setBar((b) => ({ ...minimizeChat(b), openProjectId: projectId }));
    focusChat();
  };
  /** Move to group, and Remove from group when there's no project: the chat's project follows its tab. */
  const setChatProject = (chatId: string, projectId: string | undefined) => {
    setChats((all) => all.map((x) => (x.id === chatId ? { ...x, projectId } : x)));
    setBar((b) => (projectId ? moveChatToProject(b, chatId, projectId) : removeChatFromProject(b, chatId)));
  };
  const closeGroup = (projectId: string) => {
    // The group's chat window goes with it, sent or not.
    const openHere = (unsent?.open ? drafts[unsent.id]?.projectId : chats.find((x) => x.id === bar.currentId)?.projectId) === projectId;
    if (openHere) {
      setFullScreen(false);
      setUnsent((x) => x && { ...x, open: false });
    }
    setBar((b) => hideProject(openHere ? minimizeChat(b) : b, projectId));
  };
  /** Puts the open chat away. Focus goes to its tab, or to New Chat for one that hasn't been sent. */
  const minimize = () => {
    if (shownChat) focusTab(shownChat.id);
    setUnsent((x) => x && { ...x, open: false });
    setBar(minimizeChat);
    setFullScreen(false);
  };
  const deleteChat = (id: string) => {
    dismissChat(id);
    setChats((all) => all.filter((x) => x.id !== id));
    setDrafts(({ [id]: _gone, ...rest }) => rest);
    focusTab(id);
  };
  const renameChat = () => {
    setChats((all) => all.map((x) => (x.id === chatDialog?.id ? { ...x, title: chatName.trim() } : x)));
    setChatDialog(null);
  };
  const openChatDialog = (kind: NonNullable<typeof chatDialog>['kind']) => {
    setChatMenu(null);
    if (!shownChat) return;
    setChatName(shownChat.title);
    setChatDialog({ kind, id: shownChat.id });
  };

  // Esc puts the chat away but keeps its tab; it never hides the chat. In full screen it only leaves full screen.
  const onEscape = useRef<(e: KeyboardEvent) => void>(() => {});
  onEscape.current = (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || !shownChat) return;
    // An open menu or dialog takes Esc first, and so does a field elsewhere on the page.
    if (document.querySelector('.MuiModal-root:not(.MuiModal-hidden)')) return;
    const el = document.activeElement;
    if (el?.matches('input, textarea') && !el.closest('section[aria-label^="Chat:"]')) return;
    if (fullScreen) setFullScreen(false);
    else minimize();
  };
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onEscape.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  /** Hides the chat from the bar and closes its panel. It stays in Chat history, draft included. */
  const dismissChat = (id: string) => {
    if (id === bar.currentId) setFullScreen(false);
    setBar((b) => hideChat(b, id));
  };
  const sendChat = (id: string, text: string) => {
    const add = (message: Message, change?: Partial<Chat>) =>
      setChats((all) => all.map((x) => (x.id === id ? { ...x, ...change, updatedAt: Date.now(), messages: [...x.messages, message] } : x)));
    const message: Message = { id: uid(), role: 'user', text };
    if (unsent?.id === id) {
      // The first message creates the chat: only now does it get a name, a tab, a place in Chat history and, for good, its project.
      const projectId = drafts[id]?.projectId;
      setChats((all) => [{ id, title: text.slice(0, 80), updatedAt: Date.now(), projectId, messages: [message] }, ...all]);
      setBar((b) => openChat(b, { id, projectId }));
      setUnsent(null);
    } else {
      add(message);
    }
    setBusyIds((ids) => [...ids, id]);
    window.setTimeout(() => {
      // The turn is done. If the user has gone elsewhere, flag it, and bring its tab back if it was hidden.
      const away = barState.current.currentId !== id;
      add({ id: uid(), role: 'advisor', text: SANDBOX_REPLY }, { unread: away });
      const chat = chatsState.current.find((x) => x.id === id);
      if (chat && !barChatIds(barState.current.items).includes(id)) {
        holdWindow();
        setBar((b) => showChatTab(b, chat));
      }
      setBusyIds((ids) => ids.filter((x) => x !== id));
    }, REPLY_MS);
  };

  const newConversation = () => {
    const id = uid();
    setConversations((list) => [{ id, title: '', group: 'Today', messages: [] }, ...list]);
    setCurrentId(id);
    setDraft('');
    setAttachments([]);
    setHomeProjectId(undefined);
  };
  const deleteConversation = (id: string) =>
    setConversations((list) => {
      const next = list.filter((x) => x.id !== id);
      if (!next.length) next.push({ id: uid(), title: '', group: 'Today', messages: [] });
      if (id === currentId) setCurrentId(next[0].id);
      return next;
    });

  const send = (id: string, text: string) => {
    setConversations((list) =>
      list.map((x) =>
        x.id === id
          ? { ...x, title: x.title || text.slice(0, 48), messages: [...x.messages, { id: uid(), role: 'user', text }] }
          : x,
      ),
    );
    setBusyIds((ids) => [...ids, id]);
    window.setTimeout(() => {
      setConversations((list) =>
        list.map((x) =>
          x.id === id
            ? { ...x, messages: [...x.messages, { id: uid(), role: 'advisor', text: SANDBOX_REPLY }] }
            : x,
        ),
      );
      setBusyIds((ids) => ids.filter((x) => x !== id));
    }, REPLY_MS);
  };

  const composer = (
    <AdvisorComposer
      projects={projects}
      projectId={homeProjectId}
      onCreateProject={() => (setNewProjectFor(HOME), setNewProject(''))}
      // The project is fixed once the conversation has started.
      onProjectChange={hasMessages ? undefined : setHomeProjectId}
      placeholder={hasMessages ? 'Ask a follow-up...' : undefined}
      value={draft}
      onChange={setDraft}
      onSend={(text) => {
        if (!current) return;
        send(current.id, text);
        setDraft('');
        setAttachments([]);
      }}
      auto={auto}
      onAutoChange={setAuto}
      effort={effort}
      onEffortChange={setEffort}
      attachments={attachments}
      onAttach={(files) => setAttachments((a) => [...a, ...files])}
      onRemoveAttachment={(i) => setAttachments((a) => a.filter((_, j) => j !== i))}
      busy={busy}
    />
  );

  return (
    <div style={{ display: 'flex', height: '100vh', minHeight: 600, backgroundColor: c('bg/app') }}>
      <Sidebar
        current={navCurrent}
        destinations={destinations.map((d) => (d.id === INBOX ? { ...d, count: inboxUnread || undefined } : d))}
        onNavigate={(id) => {
          if (PAGES.includes(id)) setNavCurrent(id);
          onNavigate?.(id);
        }}
        account={ACCOUNT}
        hideNotifications
        collapsed={navCollapsed}
        onToggleCollapsed={() => setNavCollapsed((v) => !v)}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0, height: '100%', padding: '8px 6px 2px 0' }}>
        <div ref={rowRef} style={{ position: 'relative', display: 'flex', gap: PANEL_GAP, flex: 1, minHeight: 0 }}>
          <div style={{ display: shownChat && panelView === 'full' ? 'none' : 'flex', flex: 1, minWidth: 0, backgroundColor: c('bg/surface'), borderRadius: r('lg'), overflow: 'hidden' }}>
            {navCurrent === PROJECTS ? <ProjectsPage /> : null}
            {navCurrent === INBOX ? <InboxPage onUnread={setInboxUnread} /> : null}
            {navCurrent === MY_WORK ? <MyWorkPage greeting={`${greeting()}, ${ACCOUNT.name}`} /> : null}
            {/* Main */}
            <main style={{ display: navCurrent === HOME ? 'flex' : 'none', flexDirection: 'column', flex: 1, minWidth: 0, height: '100%' }}>
              <header style={{ display: 'flex', alignItems: 'center', gap: 4, height: 44, padding: '0 12px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
                {/* The title opens Chat history, the same list as the clock on the chat bar. */}
                <ButtonBase
                  aria-haspopup="dialog"
                  aria-expanded={!!titleMenu}
                  onClick={(e) => setTitleMenu(e.currentTarget)}
                  sx={{ minWidth: 0, gap: '4px', padding: '4px 6px 4px 8px', borderRadius: r('sm'), color: c('text/default'), '&:hover, &[aria-expanded=true]': { backgroundColor: state.hover }, '&.Mui-focusVisible': focusRing }}
                >
                  <h1 style={{ ...t('Title/Card'), margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current?.title || UNTITLED}</h1>
                  <Icon name="expand_more" size={16} />
                </ButtonBase>
                <span style={{ flex: 1 }} />
                <IconButton icon="more_horiz" label="More" aria-haspopup="menu" aria-expanded={!!homeMenu} active={!!homeMenu} onClick={(e) => setHomeMenu(e.currentTarget)} />
              </header>

              {current && hasMessages ? (
                <>
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 16px' }}>
                    <div style={{ maxWidth: 712, margin: '0 auto', padding: '16px 0 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
                      {current.messages.map((m) => (m.role === 'user' ? <UserMessage key={m.id}>{m.text}</UserMessage> : <AdvisorAnswer key={m.id} text={m.text} onAsk={(text) => send(current.id, text)} onDownload={() => printChat(current.title || UNTITLED, current.messages)} />))}
                      {busy ? <WorkingMessage /> : null}
                      <div ref={threadEnd} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', padding: '0 clamp(16px, 100% - 538px, 50px) 24px' }}>{composer}</div>
                </>
              ) : (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0 clamp(16px, 100% - 538px, 50px) 32px', overflow: 'hidden' }}>
                  <div style={{ position: 'relative', width: 712, maxWidth: '100%' }}>
                    {/* The Praxi outline behind the greeting, fading out towards the prompt box. */}
                    <img src={outlineUrl} alt="" aria-hidden style={{ position: 'absolute', left: 111, top: -150, width: 350, height: 268, pointerEvents: 'none' }} />
                    <div
                      aria-hidden
                      style={{
                        position: 'absolute',
                        left: 101,
                        top: -160,
                        width: 370,
                        height: 288,
                        pointerEvents: 'none',
                        backgroundImage: `linear-gradient(180deg, transparent 0%, color-mix(in srgb, ${c('bg/surface')} 10%, transparent) 30%, ${c('bg/surface')} 85%)`,
                      }}
                    />
                    <h2 style={{ position: 'relative', ...t('Title/Greeting'), fontSize: 32, lineHeight: '40px', color: c('text/default'), margin: 0, paddingBottom: 24, textAlign: 'center' }}>
                      {greeting()}, {ACCOUNT.name}
                    </h2>
                    <div style={{ position: 'relative' }}>{composer}</div>
                  </div>
                </div>
              )}
            </main>
          </div>

          {shownChat ? (
            <div
              ref={windowRef}
              style={{
                overflow: 'clip',
                borderRadius: r('lg'),
                ...(panelView === 'docked'
                  ? { position: 'absolute', right: 0, bottom: 6, zIndex: 2, width: WINDOW_WIDTH, maxWidth: '100%', height: 'min(640px, 100% - 14px)', boxShadow: `${fx('Elevation/2 Menu')}, 0 0 0 1px ${c('line/default')}` }
                  : { position: 'relative', right: undefined, flexShrink: 0, ...(panelView === 'side' ? { width: SIDEBAR_WIDTH } : { flex: 1, minWidth: 0 }) }),
              }}
            >
              {[...leavingChats, shownChat].map((chat) => (
                <ChatPanel
                  key={chat.id}
                  title={chat.title}
                  messages={chat.messages}
                  busy={busyIds.includes(chat.id)}
                  draft={drafts[chat.id] ?? emptyDraft}
                  onDraftChange={(d) => setDrafts((all) => ({ ...all, [chat.id]: d }))}
                  onSend={(text) => {
                    sendChat(chat.id, text);
                    setDrafts((all) => ({ ...all, [chat.id]: { ...(all[chat.id] ?? emptyDraft), text: '', attachments: [], projectId: undefined } }));
                  }}
                  projects={projects}
                  projectId={chat.projectId}
                  view={panelView}
                  motion={chat.id !== shownChat.id ? 'leave' : arrival?.id === chat.id ? arrival.motion : undefined}
                  canPin={canPin}
                  onSwitchView={() => {
                    if (fullScreen) setFullScreen(false);
                    else setPosition(panelView === 'docked' ? 'side' : 'docked');
                    focusChat();
                  }}
                  onMore={setChatMenu}
                  moreOpen={!!chatMenu}
                  onClose={minimize}
                  onCreateProject={() => (setNewProjectFor(chat.id), setNewProject(''))}
                  // On the Projects page the chat is already with its project.
                  onOpenProject={navCurrent === PROJECTS ? undefined : () => (setFullScreen(false), setNavCurrent(PROJECTS))}
                />
              ))}
            </div>
          ) : null}
        </div>

        <footer ref={barRef}>
          <ChatBar
            items={bar.items}
            // While the Advisor works on a chat, its tab shows the loading icon.
            chats={chats.map((x) => (busyIds.includes(x.id) ? { ...x, busy: true } : x))}
            projects={projects}
            openProjectId={bar.openProjectId}
            currentId={bar.currentId}
            onSelect={(id) => (id === bar.currentId ? minimize() : showChat(id))}
            onDismiss={dismissChat}
            onNewChat={newChat}
            newChatOpen={composing}
            onHistorySelect={(id) => showChat(id)}
            onToggleProject={(id) => setBar((b) => toggleProject(b, id))}
            onReorder={(keys) => setBar((b) => reorderItems(b, keys))}
            onReorderProject={(id, ids) => setBar((b) => reorderProjectChats(b, id, ids))}
            onMoveToProject={setChatProject}
            onRemoveFromProject={(id) => setChatProject(id, undefined)}
            onNewChatInProject={newChatIn}
            onCloseProject={closeGroup}
          />
        </footer>
      </div>

      {/* Chat menu & dialogs */}
      <Menu anchorEl={chatMenu} open={!!chatMenu && !!shownChat} onClose={() => setChatMenu(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        {/* An unsent chat has nothing to rename, log, export or delete yet. */}
        <MenuItem icon="edit" disabled={composing} onClick={() => openChatDialog('rename')}>Rename Chat</MenuItem>
        <MenuItem
          icon={fullScreen ? 'close_fullscreen' : 'open_in_full'}
          onClick={() => {
            setChatMenu(null);
            setFullScreen((v) => !v);
          }}
        >
          {fullScreen ? 'Exit Fullscreen' : 'Fullscreen View'}
        </MenuItem>
        <MenuItem icon="fact_check" disabled={composing} onClick={() => openChatDialog('questions')}>Question Log</MenuItem>
        {/* Export moved to Download under each answer. */}
        <MenuItem
          icon="rate_review"
          onClick={() => {
            setFeedback('');
            openChatDialog('feedback');
          }}
        >
          Give Feedback
        </MenuItem>
        <MenuItem icon="menu_book" disabled={composing} onClick={() => openChatDialog('knowledge')}>Conversation Knowledge</MenuItem>
        <MenuItem icon="delete" danger disabled={composing} onClick={() => openChatDialog('delete')}>Delete Chat</MenuItem>
      </Menu>

      <Dialog
        open={chatDialog?.kind === 'rename'}
        onClose={() => setChatDialog(null)}
        title="Rename chat"
        footer={{ onCancel: () => setChatDialog(null), primary: { label: 'Save', disabled: !chatName.trim(), onClick: () => renameChat() } }}
      >
        <Input icon={null} autoFocus fullWidth value={chatName} onChange={(e) => setChatName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && chatName.trim() && renameChat()} inputProps={{ 'aria-label': 'Chat name' }} />
      </Dialog>

      <Dialog
        open={chatDialog?.kind === 'delete'}
        onClose={() => setChatDialog(null)}
        title="Delete this chat?"
        footer={{
          onCancel: () => setChatDialog(null),
          primary: {
            label: 'Delete chat',
            variant: 'danger',
            onClick: () => {
              if (chatDialog) deleteChat(chatDialog.id);
              setChatDialog(null);
            },
          },
        }}
      >
        “{dialogChat?.title}” will be removed from the chat bar and Chat history. You can’t undo this.
      </Dialog>

      <Dialog
        open={chatDialog?.kind === 'feedback'}
        onClose={() => setChatDialog(null)}
        title="Give feedback"
        subtitle="Tell us what worked or didn’t in this chat. (Sandbox: nothing is sent.)"
        footer={{ onCancel: () => setChatDialog(null), primary: { label: 'Send feedback', disabled: !feedback.trim(), onClick: () => setChatDialog(null) } }}
      >
        <Input icon={null} autoFocus fullWidth multiline minRows={4} value={feedback} onChange={(e) => setFeedback(e.target.value)} inputProps={{ 'aria-label': 'Feedback' }} sx={{ height: 'auto', alignItems: 'flex-start', py: '8px' }} />
      </Dialog>

      {/* Question Log and Conversation Knowledge aren't designed yet: these show what the sandbox has. */}
      <Dialog open={chatDialog?.kind === 'questions'} onClose={() => setChatDialog(null)} title="Question log" subtitle="What you asked in this chat.">
        <ol style={{ margin: '0 0 12px', paddingLeft: 20 }}>
          {dialogChat?.messages.filter((m) => m.role === 'user').map((m) => <li key={m.id} style={{ marginBottom: 6 }}>{m.text}</li>)}
        </ol>
        {dialogChat?.messages.length ? null : <p style={{ margin: '0 0 12px', color: c('text/tertiary') }}>No questions yet.</p>}
      </Dialog>
      <Dialog open={chatDialog?.kind === 'knowledge'} onClose={() => setChatDialog(null)} title="Conversation knowledge" subtitle="What the Advisor can use in this chat.">
        <p style={{ margin: '0 0 12px' }}>Project: {projects.find((x) => x.id === dialogChat?.projectId)?.name ?? 'None'}</p>
        <p style={{ margin: '0 0 12px' }}>Attached files: {drafts[chatDialog?.id ?? '']?.attachments.map((x) => x.name).join(', ') || 'None'}</p>
      </Dialog>

      {/* Create new project, from the prompt box's project menu: the new project is picked for this conversation. */}
      <Dialog
        open={newProject !== null}
        onClose={() => setNewProject(null)}
        title="Create new project"
        footer={{
          onCancel: () => setNewProject(null),
          primary: {
            label: 'Create project',
            disabled: !newProject?.trim(),
            onClick: () => {
              const id = uid();
              setProjects((all) => [...all, { id, name: (newProject ?? '').trim() }]);
              if (newProjectFor === HOME) setHomeProjectId(id);
              else setDrafts((all) => ({ ...all, [newProjectFor]: { ...(all[newProjectFor] ?? emptyDraft), projectId: id } }));
              setNewProject(null);
            },
          },
        }}
      >
        <Input icon={null} autoFocus fullWidth placeholder="Project name" value={newProject ?? ''} onChange={(e) => setNewProject(e.target.value)} inputProps={{ 'aria-label': 'Project name' }} />
      </Dialog>

      {/* Page menus & dialogs */}
      <Popover
        open={!!titleMenu}
        anchorEl={titleMenu}
        onClose={() => setTitleMenu(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: -4, horizontal: 'left' }}
        marginThreshold={8}
        slotProps={{ paper: { sx: { width: 384, maxWidth: 'calc(100vw - 16px)', maxHeight: 'min(720px, calc(100vh - 64px))', display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: c('bg/raised'), borderRadius: r('lg'), boxShadow: `${fx('Elevation/2 Menu')}, 0 0 0 1px ${c('line/default')}` } } }}
      >
        <ChatHistory
          autoFocus
          chats={chats}
          currentId={bar.currentId}
          barIds={barChatIds(bar.items)}
          onSelect={(id) => {
            setTitleMenu(null);
            showChat(id);
          }}
        />
      </Popover>

      <Menu anchorEl={homeMenu} open={!!homeMenu} onClose={() => setHomeMenu(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <MenuItem
          icon="edit"
          onClick={() => {
            if (current) setRenaming({ id: current.id, title: current.title });
            setHomeMenu(null);
          }}
        >
          Rename Chat
        </MenuItem>
        {/* The page is already the full view, so there is nothing to exit to yet. */}
        <MenuItem icon="close_fullscreen" onClick={() => setHomeMenu(null)}>
          Exit Fullscreen
        </MenuItem>
        <MenuItem
          icon="fact_check"
          onClick={() => {
            if (current) setChatDialog({ kind: 'questions', id: current.id });
            setHomeMenu(null);
          }}
        >
          Question Log
        </MenuItem>
        <MenuItem
          icon="picture_as_pdf"
          disabled={!hasMessages}
          onClick={() => {
            setHomeMenu(null);
            if (current) printChat(current.title, current.messages);
          }}
        >
          Export as PDF
        </MenuItem>
        <MenuItem
          icon="menu_book"
          onClick={() => {
            if (current) setChatDialog({ kind: 'knowledge', id: current.id });
            setHomeMenu(null);
          }}
        >
          Conversation Knowledge
        </MenuItem>
        <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} />
        <MenuItem
          icon="drive_file_move"
          disabled={!hasMessages}
          onClick={() => {
            setHomeMenu(null);
            setConvertOpen(true);
          }}
        >
          Convert to project
        </MenuItem>
        <MenuItem icon="add" onClick={() => (newConversation(), setHomeMenu(null))}>
          New conversation
        </MenuItem>
        <MenuItem
          icon="content_copy"
          disabled={!hasMessages}
          onClick={() => {
            if (current) navigator.clipboard?.writeText(current.messages.map((m) => m.text).join('\n\n'));
            setHomeMenu(null);
          }}
        >
          Copy conversation
        </MenuItem>
        <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} />
        <MenuItem
          icon="delete"
          danger
          onClick={() => {
            if (current) deleteConversation(current.id);
            setHomeMenu(null);
          }}
        >
          Delete Chat
        </MenuItem>
      </Menu>

      <Dialog
        open={!!renaming}
        onClose={() => setRenaming(null)}
        title="Rename conversation"
        footer={{
          onCancel: () => setRenaming(null),
          primary: {
            label: 'Save',
            disabled: !renaming?.title.trim(),
            onClick: () => {
              setConversations((list) => list.map((x) => (x.id === renaming?.id ? { ...x, title: renaming.title.trim() } : x)));
              setRenaming(null);
            },
          },
        }}
      >
        <Input icon={null} autoFocus fullWidth value={renaming?.title ?? ''} onChange={(e) => setRenaming((x) => (x ? { ...x, title: e.target.value } : x))} inputProps={{ 'aria-label': 'Conversation name' }} />
      </Dialog>

      <Dialog
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        title="Convert to project"
        subtitle="Start a project from this conversation."
        footer={{ onCancel: () => setConvertOpen(false), primary: { label: 'Convert', onClick: () => setConvertOpen(false) } }}
      >
        <span style={{ ...t('Body/Default'), color: c('text/secondary') }}>The conversation and its sources become the project’s first workpaper. (Sandbox: nothing is created.)</span>
      </Dialog>
    </div>
  );
}
