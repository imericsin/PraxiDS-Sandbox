import ButtonBase from '@mui/material/ButtonBase';
import { useEffect, useState, type ReactNode } from 'react';
import { BrandMark, Button, Icon, IconButton, LucideIcon, Menu, MenuGroupLabel, MenuItem, Tooltip, c, focusRing, r, state, t, type IconName } from '../ds';

/**
 * My Inbox (Figma: Dec 30 deck, "04 - Inbox and Projects": 2511:50727 first-time user; list from Sandbox / Explorations, Option F), built from Praxi DS components.
 * The inbox is read-only: it lists what happened, and replying happens in the thread. Sample data: nothing is saved.
 */

/** Agent responses: what Praxi was asked to send. Accounting updates: new ASUs. System changes: updates to Praxi itself. */
type Category = 'agent' | 'accounting' | 'system';
type Who = { initial: string } | 'praxi' | 'bell';
interface Notice {
  id: string;
  who: Who;
  actor: string;
  verb?: string;
  object: string;
  date: string;
  preview: string;
  category: Category;
  unread?: boolean;
  /** What opens on the right, where it differs from the row. */
  detail?: { title: string; body: string };
}

const sampleNotices: Notice[] = [
  { id: 'n1', who: { initial: 'J' }, actor: 'James', verb: 'mentioned you in', object: 'Lease Amortization Checklist', date: 'Dec 11', preview: 'Can you confirm the discount rate for the Q3 leases?', category: 'system', unread: true, detail: { title: 'Discount rate for the Q3 leases', body: 'Can you confirm the discount rate for the Q3 leases? I used 6.5% from the last memo, but the treasury note says 6.25%.' } },
  { id: 'n2', who: 'bell', actor: 'Policy update', object: 'Revenue recognition policy', date: 'Dec 10', preview: 'Section 4 on variable consideration was revised', category: 'accounting' },
  { id: 'n3', who: 'praxi', actor: 'Praxi Advisor', verb: 'replied in', object: 'ASC 842 remeasurement', date: 'Dec 9', preview: 'The modification date drives the remeasurement, not the signing date.', category: 'agent', unread: true },
  { id: 'n4', who: { initial: 'M' }, actor: 'Maria', verb: 'approved', object: 'Acme lease modification', date: 'Dec 8', preview: 'Approved with no changes requested', category: 'system' },
  { id: 'n5', who: 'praxi', actor: 'Accounting update', object: 'New ASU on lease modifications', date: 'Dec 7', preview: 'Summary and affected projects inside', category: 'accounting', unread: true },
  { id: 'n6', who: 'praxi', actor: 'Praxi', verb: 'sent', object: 'Q4 accounting updates summary', date: 'Nov 24', preview: 'Sent to everyone in the company, as you asked', category: 'agent', detail: { title: 'Q4 accounting updates summary', body: 'You asked Praxi to send a summary of this quarter’s accounting updates to everyone in the company. Three updates are covered: the revenue recognition policy change, the new ASU on lease modifications, and the Q4 SSP benchmark review.' } },
  { id: 'n7', who: { initial: 'M' }, actor: 'Maria', verb: 'asked you to review', object: 'Technical Accounting Memo', date: 'Nov 12', preview: 'Embedded derivative assessment, draft 2', category: 'system' },
  { id: 'n8', who: { initial: 'A' }, actor: 'Angel', verb: 'added you to', object: 'Q3 Close', date: 'Oct 2', preview: 'Project in Sandbox', category: 'system' },
  { id: 'n9', who: 'bell', actor: 'Praxi update', object: 'Suggested follow-ups', date: 'Sept 30', preview: 'Answers now suggest what to ask next.', category: 'system' },
];

/** The tabs above the list: what Praxi was asked to send, ASUs and policy changes, and system changes. */
const kinds: { value: Category | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'agent', label: 'Praxi' },
  { value: 'accounting', label: 'ASU' },
  { value: 'system', label: 'System' },
];

/** Who it's from: a person's initial, Praxi, or the system bell. */
function WhoTile({ who, size = 28 }: { who: Who; size?: number }) {
  return (
    <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: size, height: size, borderRadius: 6, backgroundColor: c('bg/surface'), boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t('Small/Label strong'), color: c('text/default') }}>
      {who === 'praxi' ? <BrandMark height={9} aria-hidden role={undefined} aria-label={undefined} /> : who === 'bell' ? <LucideIcon name="bell" size={14} /> : who.initial}
    </span>
  );
}

const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } as const;

const introCards: { icon: ReactNode; title: string; text: string; who: Who; example: string }[] = [
  { icon: <BrandMark height={11} aria-hidden role={undefined} aria-label={undefined} />, title: 'Agent responses', text: 'What you ask Praxi to send to you or the whole company.', who: 'praxi', example: 'Q4 ASU update' },
  { icon: <Icon name="chat_bubble" size={20} />, title: 'Accounting updates', text: 'Policy changes and new ASUs, so you’re always working from the latest.', who: { initial: 'J' }, example: 'New ASU on lease modifications' },
  { icon: <LucideIcon name="bell" size={18} />, title: 'System changes', text: 'New features and updates to Praxi. You’ll hear about them here first.', who: 'bell', example: 'New in Praxi: suggested follow-ups' },
];

/** Kept while the app is open, so leaving the Inbox and coming back doesn't reset it. A reload starts over. */
let kept = { intro: true, notices: sampleNotices };

export function InboxPage({ onUnread }: { onUnread?: (count: number) => void }) {
  /** First visit: what the inbox is, before the list. */
  const [intro, setIntro] = useState(kept.intro);
  const [notices, setNotices] = useState(kept.notices);
  const [kind, setKind] = useState<Category | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [currentId, setCurrentId] = useState('n1');
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null);

  const unread = notices.filter((x) => x.unread).length;
  const shown = notices.filter((x) => (!kind || x.category === kind) && (!unreadOnly || x.unread));
  // Sample dates: December is this month.
  const recent = shown.filter((x) => x.date.startsWith('Dec'));
  const older = shown.filter((x) => !x.date.startsWith('Dec'));
  // Only what the list shows can be open, so the reading pane follows the tab and the filter.
  const current = shown.find((x) => x.id === currentId);
  useEffect(() => {
    kept = { intro, notices };
    onUnread?.(unread);
  }, [intro, notices, unread, onUnread]);
  const open = (id: string) => {
    setCurrentId(id);
    setNotices((all) => all.map((x) => (x.id === id ? { ...x, unread: false } : x)));
  };
  const row = (x: Notice) => (
    <NoticeRow
      key={x.id}
      notice={x}
      selected={x.id === current?.id}
      onOpen={() => open(x.id)}
      onUnread={() => setNotices((all) => all.map((n) => (n.id === x.id ? { ...n, unread: true } : n)))}
      onArchive={() => setNotices((all) => all.filter((n) => n.id !== x.id))}
    />
  );
  const groupLabel = { ...t('Small/Caption'), color: c('text/secondary'), padding: '10px 16px 4px', flexShrink: 0 } as const;

  return (
    <main style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: '100%' }}>
      {intro ? (
        <header style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 20px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
          <h1 style={{ ...t('Body/Strong'), color: c('text/default'), margin: 0 }}>My Inbox</h1>
        </header>
      ) : null}

      {intro ? (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 36px' }}>
          <div style={{ width: 944, maxWidth: '100%' }}>
            <h2 style={{ ...t('Title/Page'), fontWeight: 400, color: c('text/default'), margin: 0, textAlign: 'center' }}>Your inbox is read-only</h2>
            <p style={{ ...t('Body/Default'), color: c('text/secondary'), margin: '12px 0 28px', textAlign: 'center' }}>A calm place to catch up. Everything worth knowing lands here.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
              {introCards.map((card) => (
                <div key={card.title} style={{ display: 'flex', flexDirection: 'column', minHeight: 200, boxSizing: 'border-box', padding: 24, borderRadius: 12, border: `1px solid ${c('line/default')}` }}>
                  <span style={{ display: 'flex', alignItems: 'center', height: 20, color: c('text/default') }}>{card.icon}</span>
                  <span style={{ ...t('Title/Card'), color: c('text/default'), marginTop: 18 }}>{card.title}</span>
                  <span style={{ ...t('Body/Default'), color: c('text/secondary'), marginTop: 8, flex: 1 }}>{card.text}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 16, marginTop: 16, borderTop: `1px solid ${c('line/default')}`, ...t('Small/Label'), color: c('text/secondary') }}>
                    <WhoTile who={card.who} size={20} />
                    <span style={oneLine}>{card.example}</span>
                  </span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 36 }}>
              <Button size="small" onClick={() => setIntro(false)}>
                Continue
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
          <div style={{ width: 380, maxWidth: '45%', flexShrink: 0, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${c('line/default')}` }}>
            <header style={{ display: 'flex', alignItems: 'center', height: 52, padding: '0 8px 0 16px', flexShrink: 0 }}>
              <h1 style={{ ...t('Title/Card'), color: c('text/default'), margin: 0, flex: 1 }}>Inbox ({notices.length})</h1>
              <IconButton icon="filter_list" label="Filter" aria-haspopup="menu" aria-expanded={!!filterAnchor} active={!!filterAnchor || unreadOnly} onClick={(e) => setFilterAnchor(e.currentTarget)} />
              <IconButton icon="more_horiz" label="More" aria-haspopup="menu" aria-expanded={!!moreAnchor} active={!!moreAnchor} onClick={(e) => setMoreAnchor(e.currentTarget)} />
            </header>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '0 8px 10px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
              {kinds.map((x) => (
                <ButtonBase
                  key={x.label}
                  aria-pressed={kind === x.value}
                  onClick={() => setKind(x.value)}
                  sx={{ height: 28, padding: '0 8px', borderRadius: r('sm'), ...t(kind === x.value ? 'Small/Label strong' : 'Small/Label'), whiteSpace: 'nowrap', color: kind === x.value ? c('text/default') : c('text/secondary'), backgroundColor: kind === x.value ? c('bg/sunken') : 'transparent', '&:hover': { backgroundColor: kind === x.value ? c('bg/sunken') : state.hover }, '&.Mui-focusVisible': focusRing }}
                >
                  {x.label} ({notices.filter((n) => !x.value || n.category === x.value).length})
                </ButtonBase>
              ))}
              <span style={{ flex: 1 }} />
              <IconButton icon="add" label="Add a view" />
            </div>
            <div role="listbox" aria-label="Notifications" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1, paddingBottom: 8 }}>
              {recent.length ? <span style={groupLabel}>This month</span> : null}
              {recent.map(row)}
              {older.length ? <span style={groupLabel}>Earlier</span> : null}
              {older.map(row)}
              {shown.length ? null : <p style={{ ...t('Small/Label'), color: c('text/tertiary'), margin: 0, padding: '14px 16px' }}>Nothing here.</p>}
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0, display: 'flex', padding: 20 }}>
            <section aria-label="Notification" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', borderRadius: 10, border: `1px solid ${c('line/default')}`, overflow: 'hidden' }}>
              {current ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 38, padding: '0 16px', backgroundColor: c('bg/sunken'), flexShrink: 0 }}>
                    <Icon name={(current.category === 'system' ? 'notifications' : 'rate_review') satisfies IconName} size={16} />
                    <span style={{ ...t('Body/Strong'), color: c('text/default'), ...oneLine }}>{current.detail?.title ?? current.object}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', height: 36, padding: '0 16px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0, ...t('Small/Label'), color: c('text/default') }}>
                    <span style={{ flex: 1 }}>@ {current.actor}</span>
                    <a href="#" onClick={(e) => e.preventDefault()} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, ...t('Small/Caption'), color: c('text/secondary'), textDecoration: 'underline' }}>
                      Thread
                      <Icon name="open_in_new" size={14} />
                    </a>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', gap: 12, padding: 16 }}>
                    <WhoTile who={current.who} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                      <span style={{ ...t('Body/Strong'), color: c('text/default') }}>{current.actor}</span>
                      <span style={{ ...t('Body/Default'), color: c('text/default') }}>{current.detail?.body ?? current.preview}</span>
                    </div>
                  </div>
                  <div style={{ margin: '0 14px 14px', padding: '8px 12px', borderRadius: 8, backgroundColor: c('bg/sunken'), textAlign: 'center', flexShrink: 0, ...t('Small/Label'), color: c('text/secondary') }}>
                    The inbox is read-only.{' '}
                    <a href="#" onClick={(e) => e.preventDefault()} style={{ ...t('Small/Label strong'), color: c('text/default'), textDecoration: 'underline', marginLeft: 4 }}>
                      Open the thread to reply
                    </a>
                  </div>
                </>
              ) : (
                <p style={{ ...t('Small/Label'), color: c('text/tertiary'), margin: 'auto' }}>Pick a notification to read it.</p>
              )}
            </section>
          </div>
        </div>
      )}

      <Menu anchorEl={filterAnchor} open={!!filterAnchor} onClose={() => setFilterAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <MenuGroupLabel>Show</MenuGroupLabel>
        <MenuItem endIcon={unreadOnly ? undefined : 'check'} onClick={() => (setUnreadOnly(false), setFilterAnchor(null))}>
          All notifications
        </MenuItem>
        <MenuItem onClick={() => (setUnreadOnly(true), setFilterAnchor(null))}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1 }}>Unread only</span>
            {unreadOnly ? <Icon name="check" size={18} color="text/secondary" /> : <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>{unread}</span>}
          </span>
        </MenuItem>
      </Menu>
      <Menu anchorEl={moreAnchor} open={!!moreAnchor} onClose={() => setMoreAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <MenuItem onClick={() => (setNotices((all) => all.map((x) => ({ ...x, unread: false }))), setMoreAnchor(null))}>Mark all as read</MenuItem>
        <MenuItem onClick={() => (setNotices((all) => all.filter((x) => x.unread)), setMoreAnchor(null))}>Archive all read</MenuItem>
      </Menu>
    </main>
  );
}

/** One notification: the subject, then who and a line of it. Hovering (or tabbing to it) swaps the date for quiet Mark as unread and Archive icons; clicking a row doesn't show them. */
function NoticeRow({ notice, selected, onOpen, onUnread, onArchive }: { notice: Notice; selected: boolean; onOpen: () => void; onUnread: () => void; onArchive: () => void }) {
  return (
    <div role="option" aria-selected={selected} style={{ position: 'relative', flexShrink: 0, margin: '0 6px' }} className="notice">
      <ButtonBase
        onClick={onOpen}
        sx={{
          display: 'flex',
          width: '100%',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: '10px',
          padding: '9px 10px',
          borderRadius: r('md'),
          textAlign: 'left',
          backgroundColor: selected ? c('ai/subtle') : 'transparent',
          '&:hover': { backgroundColor: selected ? c('ai/subtle') : state.hover },
          '&.Mui-focusVisible': focusRing,
          '.notice:hover &, .notice:has(:focus-visible) &': { '& .when': { visibility: 'hidden' }, '& .preview': { marginRight: '48px' } },
        }}
      >
        <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 24, height: 24, borderRadius: 999, backgroundColor: c('bg/sunken'), ...t('Small/Label strong'), color: c('text/default') }}>
          {notice.who === 'praxi' ? <BrandMark height={8} aria-hidden role={undefined} aria-label={undefined} /> : notice.who === 'bell' ? <LucideIcon name="bell" size={13} /> : notice.who.initial}
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ ...t(notice.unread ? 'Body/Strong' : 'Body/Default'), color: c('text/default'), flex: 1, ...oneLine }}>{notice.detail?.title ?? notice.object}</span>
            <span className="when" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...t('Small/Caption'), color: c('text/secondary'), whiteSpace: 'nowrap' }}>
              {notice.date}
              <span aria-label={notice.unread ? 'Unread' : undefined} style={{ width: 6, height: 6, borderRadius: 999, backgroundColor: notice.unread ? c('ai/default') : 'transparent' }} />
            </span>
          </span>
          <span className="preview" style={{ ...t('Small/Label'), color: c('text/secondary'), ...oneLine }}>
            {notice.actor}: {notice.preview}
          </span>
        </span>
      </ButtonBase>
      <span className="actions" style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', display: 'inline-flex', gap: 2 }}>
        <Tooltip title="Mark as unread">
          <span>
            <IconButton icon="mail" label="Mark as unread" iconSize={15} sx={{ width: 24, height: 24, color: c('text/secondary') }} onClick={onUnread} />
          </span>
        </Tooltip>
        <Tooltip title="Archive">
          <span>
            <IconButton icon="archive" label="Archive" iconSize={15} sx={{ width: 24, height: 24, color: c('text/secondary') }} onClick={onArchive} />
          </span>
        </Tooltip>
      </span>
      <style>{`.notice .actions { visibility: hidden; } .notice:hover .actions, .notice:has(:focus-visible) .actions { visibility: visible; }`}</style>
    </div>
  );
}
