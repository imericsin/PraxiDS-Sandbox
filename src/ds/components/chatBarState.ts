/**
 * Chat bar rules, free of React and of any backend, so production can reuse or port them.
 * The bar only decides what is visible: hiding a chat never deletes it. See docs/chat-bar.md.
 */

/** Chats visible on the bar at once, counting those inside ProjectTabs whether open or collapsed. */
export const CHAT_BAR_LIMIT = 10;

export type ChatBarItem = { type: 'chat'; id: string } | { type: 'project'; id: string; chatIds: string[] };

export interface ChatBarState {
  /** Left to right. New chats go on the right, next to New Chat; the first one is the first to be hidden. */
  items: ChatBarItem[];
  /** The chat whose window is open, if any. */
  currentId: string | null;
  /** The ProjectTab the user expanded, if any. The open chat's project is expanded too: see expandedProjects. */
  openProjectId: string | null;
}

export const emptyChatBar: ChatBarState = { items: [], currentId: null, openProjectId: null };

/** Key for reordering: a chat and a project may share an id. */
export const itemKey = (item: ChatBarItem) => `${item.type}:${item.id}`;

/** Every chat on the bar, left to right. */
export const barChatIds = (items: ChatBarItem[]) => items.flatMap((x) => (x.type === 'chat' ? [x.id] : x.chatIds));

/** The project of the open chat, if it has one. */
const currentProject = ({ items, currentId }: Pick<ChatBarState, 'items' | 'currentId'>) => items.find((x) => x.type === 'project' && !!currentId && x.chatIds.includes(currentId))?.id ?? null;

/** The expanded ProjectTabs: the open chat's project, which can't be collapsed while that chat is open, and the one the user expanded. */
export const expandedProjects = (state: ChatBarState): string[] => [...new Set([currentProject(state), state.openProjectId])].filter((x): x is string => !!x);

/** Takes a chat off the bar, and its ProjectTab with it when it was the last one there. */
function without(items: ChatBarItem[], id: string): ChatBarItem[] {
  return items.flatMap((x): ChatBarItem[] => {
    if (x.type === 'chat') return x.id === id ? [] : [x];
    const chatIds = x.chatIds.filter((y) => y !== id);
    return chatIds.length ? [{ ...x, chatIds }] : [];
  });
}

function settle(state: ChatBarState): ChatBarState {
  const openProjectId = state.items.some((x) => x.type === 'project' && x.id === state.openProjectId) ? state.openProjectId : null;
  const currentId = state.currentId && barChatIds(state.items).includes(state.currentId) ? state.currentId : null;
  return { ...state, openProjectId, currentId };
}

/** Puts a chat on the bar if it isn't there, then hides the first chats past the limit, never one in `keep`. */
function add(items: ChatBarItem[], chat: { id: string; projectId?: string }, limit: number, keep: (string | null)[]): ChatBarItem[] {
  if (!barChatIds(items).includes(chat.id)) {
    const project = items.find((x) => x.type === 'project' && x.id === chat.projectId);
    if (project?.type === 'project') items = items.map((x) => (x === project ? { ...project, chatIds: [...project.chatIds, chat.id] } : x));
    else items = [...items, chat.projectId ? { type: 'project', id: chat.projectId, chatIds: [chat.id] } : { type: 'chat', id: chat.id }];
  }
  for (let ids = barChatIds(items); ids.length > limit; ids = barChatIds(items)) {
    const first = ids.find((x) => !keep.includes(x));
    if (!first) break;
    items = without(items, first);
  }
  return items;
}

/** Opens a chat: puts it on the bar if it isn't there, expands its project (or collapses the open one if the chat is outside it), and hides the first chat past the limit. */
export const openChat = (state: ChatBarState, chat: { id: string; projectId?: string }, limit = CHAT_BAR_LIMIT): ChatBarState =>
  settle({ items: add(state.items, chat, limit, [chat.id]), currentId: chat.id, openProjectId: chat.projectId ?? null });

/** Shows a chat's tab without opening it, for a hidden chat whose turn just finished. The open chat and the expanded project don't change. */
export const showChatTab = (state: ChatBarState, chat: { id: string; projectId?: string }, limit = CHAT_BAR_LIMIT): ChatBarState =>
  settle({ ...state, items: add(state.items, chat, limit, [chat.id, state.currentId]) });

/** Dismiss: takes the chat off the bar and closes its window. It stays in Chat history. */
export const hideChat = (state: ChatBarState, id: string): ChatBarState => settle({ ...state, items: without(state.items, id) });

/** Close group: takes a ProjectTab and all its chats off the bar. They stay in Chat history. */
export const hideProject = (state: ChatBarState, projectId: string): ChatBarState => settle({ ...state, items: state.items.filter((x) => !(x.type === 'project' && x.id === projectId)) });

/** Move to group: puts a chat's tab inside a ProjectTab (adding the ProjectTab if it isn't on the bar) and expands it. */
export const moveChatToProject = (state: ChatBarState, chatId: string, projectId: string, limit = CHAT_BAR_LIMIT): ChatBarState =>
  settle({ ...state, items: add(without(state.items, chatId), { id: chatId, projectId }, limit, [chatId, state.currentId]), openProjectId: projectId });

/** Remove from group: the chat becomes a tab of its own, right after the ProjectTab it was in. */
export const removeChatFromProject = (state: ChatBarState, chatId: string): ChatBarState => {
  const from = state.items.findIndex((x) => x.type === 'project' && x.chatIds.includes(chatId));
  if (from < 0) return state;
  const stays = (state.items[from] as { chatIds: string[] }).chatIds.length > 1;
  const items = without(state.items, chatId);
  items.splice(stays ? from + 1 : from, 0, { type: 'chat', id: chatId });
  return settle({ ...state, items });
};

/**
 * The project a new chat starts with, if any: the open chat's, or the expanded one.
 * It's only picked, so it can still be changed or cleared until the first message is sent.
 */
export const newChatProject = (state: ChatBarState, projectOf: (chatId: string) => string | undefined): string | undefined =>
  (state.currentId ? projectOf(state.currentId) : undefined) ?? state.openProjectId ?? undefined;

/** Closes the chat window; the tab stays, and so does its expanded project. */
export const minimizeChat = (state: ChatBarState): ChatBarState => ({ ...state, currentId: null, openProjectId: currentProject(state) ?? state.openProjectId });

/** Expands a ProjectTab, collapsing the other one the user expanded; or collapses it. The open chat's project doesn't collapse. */
export const toggleProject = (state: ChatBarState, id: string): ChatBarState =>
  id === currentProject(state) ? state : ({ ...state, openProjectId: state.openProjectId === id ? null : id });

/** New left-to-right order for the bar's own items, given as itemKey values. */
export const reorderItems = (state: ChatBarState, keys: string[]): ChatBarState => ({
  ...state,
  items: keys.flatMap((k) => state.items.find((x) => itemKey(x) === k) ?? []),
});

/** New order for the chats in one project. Ids from outside it are ignored: a chat can't change project. */
export const reorderProjectChats = (state: ChatBarState, projectId: string, ids: string[]): ChatBarState => ({
  ...state,
  items: state.items.map((x) => (x.type === 'project' && x.id === projectId ? { ...x, chatIds: ids.filter((y) => x.chatIds.includes(y)) } : x)),
});

/* ───────────────────────── Chat history ───────────────────────── */

const MINUTE = 60_000;
const DAY = 86_400_000;

/** 35min, 3h, 15d, 4w, 4mo, 2y */
export function formatAge(at: number, now: number) {
  const ms = Math.max(0, now - at);
  const days = Math.floor(ms / DAY);
  if (ms < MINUTE) return 'now';
  if (ms < 60 * MINUTE) return `${Math.floor(ms / MINUTE)}min`;
  if (days < 1) return `${Math.floor(ms / (60 * MINUTE))}h`;
  if (days < 28) return `${days}d`;
  if (days < 60) return `${Math.floor(days / 7)}w`;
  if (days < 365) return `${Math.floor(days / 30)}mo`;
  return `${Math.floor(days / 365)}y`;
}

/** Today and Yesterday follow the calendar; the rest count back in weeks. */
export function historyGroup(at: number, now: number) {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  if (at >= midnight) return 'Today';
  if (at >= new Date(midnight).setDate(new Date(midnight).getDate() - 1)) return 'Yesterday';
  const days = Math.floor((now - at) / DAY);
  if (days < 7) return 'Earlier this week';
  if (days < 14) return 'Last week';
  if (days < 21) return '2 weeks ago';
  if (days < 28) return '3 weeks ago';
  return 'Older';
}

/**
 * Filters chats by title, keeping their order. If no title contains the text, letters only have to appear in order, so dropped letters still match
 * ("lse rview" finds "Lease review").
 */
export function searchChats<T extends { title: string }>(chats: T[], query: string): T[] {
  const text = query.trim().toLowerCase();
  if (!text) return chats;
  const letters = [...text.replace(/\s+/g, '')];
  const exact = chats.filter((x) => x.title.toLowerCase().includes(text));
  if (exact.length) return exact;
  return chats.filter((x) => {
    const title = x.title.toLowerCase();
    let from = 0;
    return letters.every((letter) => (from = title.indexOf(letter, from) + 1) > 0);
  });
}
