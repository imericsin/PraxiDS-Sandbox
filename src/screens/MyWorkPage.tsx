import ButtonBase from '@mui/material/ButtonBase';
import Popover from '@mui/material/Popover';
import { useState, type ReactNode } from 'react';
import { Avatar, Button, ChatTab, Checkbox, CountBadge, Dialog, Icon, IconButton, Input, LucideIcon, Segmented, c, focusRing, fx, r, state, t, type IconName } from '../ds';

/**
 * My Work (Figma: Dec 30 deck, "03 - My Work": 2471:46888, 2528:49180, 2541:48243), built from Praxi DS components.
 * Tasks sit in groups. Open memo slides the item in from the right, where it can be approved or sent back with a note.
 * There is no checkbox: a task leaves the list when it's approved or changes are requested. Sample data: nothing is saved.
 * Teams can have thousands of projects, so the filter only lists workspaces; a project is found by typing its name in the search bar.
 */

interface Task {
  id: string;
  title: string;
  /** Where the project lives. Sample mapping: the designs don't say which workspace each project is in. */
  workspace: string;
  project: string;
  action: string;
  description?: string;
  /** A person's note under the title. */
  note?: { from: string; text: string; more?: boolean };
  file?: string;
}
interface Group {
  id: string;
  title: string;
  icon: IconName;
  column: 0 | 1;
  tasks: Task[];
}

const REVIEW = 'review-section-3';
const sampleGroups: Group[] = [
  {
    id: 'review',
    title: 'Review and approve',
    icon: 'description',
    column: 0,
    tasks: [
      { id: REVIEW, title: 'Review Maria’s changes to section 3', workspace: 'Finance', project: 'Technical Accounting Memo', action: 'Open memo', note: { from: 'Maria', text: 'Section 3 changed. Can you review it?' }, file: 'Derivative assessment.pdf' },
      { id: 'derivative', title: 'Check the derivative assessment', workspace: 'Finance', project: 'Technical Accounting Memo', action: 'Open memo', description: 'Confirm the fair-value inputs match the Q3 valuation report before sign-off.' },
      { id: 'termination', title: 'Confirm the termination clause change', workspace: 'Sandbox', project: 'Sandbox / Flags', action: 'Compare versions' },
    ],
  },
  {
    id: 'reply',
    title: 'Reply',
    icon: 'chat_bubble',
    column: 1,
    tasks: [
      { id: 'james', title: 'Reply to James: 6.5% used, treasury note says 6.25%', workspace: 'Finance', project: 'Lease Amortization Checklist', action: 'Reply', note: { from: 'James', text: 'I used 6.5%, but the treasury note says 6.25%. Which rate should the Q3 leases use?', more: true } },
      { id: 'cutoff', title: 'Ask Maria about the cut-off date', workspace: 'Finance', project: 'Technical Accounting Memo', action: 'Reply', description: 'Is revenue recognised on shipment or delivery for the December orders?' },
    ],
  },
  {
    id: 'praxi',
    title: 'Praxi needs something from you',
    icon: 'auto_awesome',
    column: 0,
    tasks: [
      { id: 'msa', title: 'Master Services Agreement', workspace: 'Sandbox', project: 'Revenue Contracts', action: 'Request', description: 'Signed copy needed for the Acme renewal; the client has the countersigned version.' },
      { id: 'order-form', title: 'Order Form 2', workspace: 'Sandbox', project: 'Revenue Contracts', action: 'Request' },
      { id: 'sow', title: 'SOW amendment', workspace: 'Sandbox', project: 'Revenue Contracts', action: 'Request' },
    ],
  },
];

/** All, or one group: Review and approve, Reply, Praxi needs something from you. */
type View = 'all' | 'review' | 'reply' | 'praxi';
const views: { value: View; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'review', label: 'Sign-offs' },
  { value: 'reply', label: 'Replies' },
  { value: 'praxi', label: 'Praxi needs' },
];

const FileChip = ({ name, raised }: { name: string; raised?: boolean }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 28, padding: '0 10px', borderRadius: 6, backgroundColor: raised ? c('bg/surface') : c('bg/sunken'), boxShadow: raised ? `inset 0 0 0 1px ${c('line/default')}` : undefined, ...t('Small/Label strong'), color: c('text/default') }}>
    <Icon name="description" size={14} />
    {name}
  </span>
);

/** The small grey button at the end of a task row. Dark while its item is open. */
const TaskAction = ({ children, active, onClick }: { children: ReactNode; active?: boolean; onClick?: () => void }) => (
  <ButtonBase
    onClick={onClick}
    aria-pressed={active || undefined}
    sx={{ flexShrink: 0, height: 24, padding: '0 8px', borderRadius: r('sm'), ...t('Small/Label strong'), whiteSpace: 'nowrap', color: active ? c('accent/on-accent') : c('text/default'), backgroundColor: active ? c('accent/default') : c('bg/sunken'), '&:hover': { backgroundColor: active ? c('accent/hover') : state.active }, '&.Mui-focusVisible': focusRing }}
  >
    {children}
  </ButtonBase>
);

function TaskRow({ task, first, open, onAction }: { task: Task; first: boolean; open: boolean; onAction: () => void }) {
  const [more, setMore] = useState(false);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '16px 0', borderTop: first ? undefined : `1px solid ${c('line/default')}` }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
        <span title={task.title} style={{ ...t('Body/Default'), color: c('text/default'), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{task.title}</span>
        {task.note ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <Avatar initials={task.note.from.slice(0, 1)} size={18} alt={task.note.from} />
            <span style={{ ...t('Small/Label'), color: c('text/secondary'), minWidth: 0 }}>
              <span style={{ display: 'block', ...(task.note.more && !more ? { overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' } : null) }}>
                <span style={{ color: c('text/default') }}>{task.note.from}:</span> {task.note.text}
              </span>
              {task.note.more ? (
                <ButtonBase onClick={() => setMore((v) => !v)} sx={{ ...t('Small/Label'), color: c('text/default'), textDecoration: 'underline', marginTop: '2px', '&.Mui-focusVisible': focusRing }}>
                  {more ? 'Show less' : 'Show more'}
                </ButtonBase>
              ) : null}
            </span>
          </div>
        ) : null}
        {task.description ? <span style={{ ...t('Small/Label'), color: c('text/secondary') }}>{task.description}</span> : null}
        {task.file ? (
          <div style={{ paddingLeft: 26 }}>
            <FileChip name={task.file} />
          </div>
        ) : null}
      </div>
      <span style={{ ...t('Small/Caption'), color: c('text/secondary'), whiteSpace: 'nowrap', lineHeight: '24px' }}>{task.project}</span>
      <TaskAction active={open} onClick={onAction}>
        {task.action}
      </TaskAction>
    </div>
  );
}

const ChangeTag = ({ children }: { children: ReactNode }) => <span style={{ display: 'inline-flex', alignItems: 'center', height: 18, padding: '0 6px', borderRadius: 4, backgroundColor: c('bg/sunken'), ...t('Small/Chip'), color: c('text/secondary') }}>{children}</span>;

const changes = [
  { title: '3.1 Embedded derivative assessment', tag: 'Edited', text: 'We concluded the feature is not clearly and closely related to the debt host, so it is separated and measured at fair value using the inputs in the Q3 valuation report.' },
  { title: '3.2 Fair value measurement', tag: 'Edited', text: 'Fair value is now measured with a lattice model rather than Black-Scholes, because the conversion feature can be exercised at several dates before maturity.' },
  { title: '3.4 Disclosure', tag: 'Added', text: 'A new paragraph discloses the valuation technique and the significant unobservable inputs as a Level 3 measurement.' },
];

/** Praxi's short read of the item, shown before the detail. */
const Summary = ({ text, points, source }: { text: string; points: string[]; source: string }) => (
  <section aria-label="Summary" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '14px 16px', marginBottom: 24, borderRadius: 10, backgroundColor: c('ai/subtle') }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...t('Small/Label strong'), color: c('ai/text') }}>
      <LucideIcon name="sparkles" size={14} />
      Summary
    </span>
    <p style={{ ...t('Body/Default'), color: c('text/default'), margin: 0 }}>{text}</p>
    <ul style={{ ...t('Body/Default'), color: c('text/default'), margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {points.map((x) => (
        <li key={x}>{x}</li>
      ))}
    </ul>
    <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>{source}</span>
  </section>
);

const summary = {
  text: 'Maria changed how the embedded derivative in the convertible note is assessed. It is now separated from the debt and measured at fair value.',
  points: ['2 sections edited and 1 added', 'Valuation moved from Black-Scholes to a lattice model', 'New Level 3 disclosure, to check against the Q3 valuation report'],
  source: 'Written by Praxi from the 3 changes below.',
};

/** A changed passage in the open document, shown as tracked changes: the old wording struck through, the new wording underlined. */
const Changed = ({ children, was }: { children: ReactNode; was?: string }) => (
  <p style={{ ...t('Body/Default'), color: c('text/default'), margin: 0, paddingLeft: 12, borderLeft: `2px solid ${c('text/default')}` }}>
    {was ? <span style={{ textDecoration: 'line-through', color: c('text/secondary') }}>{was}</span> : null}
    {was ? ' ' : null}
    <span style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{children}</span>
  </p>
);

/** The memo itself, with what changed marked in place. Sample text. */
function MemoDocument({ title }: { title: string }) {
  const heading = { ...t('Body/Strong'), color: c('text/default'), margin: 0 } as const;
  const body = { ...t('Body/Default'), color: c('text/default'), margin: 0 } as const;
  return (
    <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 24, backgroundColor: c('bg/sunken') }}>
      <article aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 620, margin: '0 auto', padding: '36px 44px 44px', borderRadius: 8, backgroundColor: c('bg/surface'), border: `1px solid ${c('line/default')}` }}>
        <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>Version 3, edited by Maria 2 hours ago</span>
        <h3 style={{ ...t('Title/App bar'), color: c('text/default'), margin: 0 }}>{title}</h3>
        <h4 style={{ ...heading, marginTop: 8 }}>3 Convertible note: embedded derivative</h4>
        <h4 style={heading}>3.1 Embedded derivative assessment</h4>
        <p style={body}>The note includes a conversion feature that lets the holder convert into ordinary shares.</p>
        <Changed was="The conversion feature was treated as closely related to the debt host and was not separated.">We concluded the feature is not clearly and closely related to the debt host, so it is separated and measured at fair value using the inputs in the Q3 valuation report.</Changed>
        <h4 style={heading}>3.2 Fair value measurement</h4>
        <Changed was="Fair value was measured with a Black-Scholes model.">Fair value is now measured with a lattice model rather than Black-Scholes, because the conversion feature can be exercised at several dates before maturity.</Changed>
        <p style={body}>Volatility and credit spread inputs are taken from the valuation specialist’s report.</p>
        <h4 style={heading}>3.3 Subsequent measurement</h4>
        <p style={{ ...body, color: c('text/secondary') }}>The derivative is remeasured at each reporting date, with changes in fair value recognised in profit or loss. The debt host is carried at amortised cost using the effective interest method.</p>
        <h4 style={heading}>3.4 Disclosure</h4>
        <Changed>A new paragraph discloses the valuation technique and the significant unobservable inputs as a Level 3 measurement.</Changed>
      </article>
    </div>
  );
}

/** An attachment opened in the full view. Sample content. */
function AttachmentDocument({ name }: { name: string }) {
  const body = { ...t('Body/Default'), color: c('text/default'), margin: 0 } as const;
  const rows = [
    ['Valuation date', '30 September'],
    ['Model', 'Lattice'],
    ['Volatility', '32%'],
    ['Credit spread', '4.1%'],
    ['Fair value', '$1.24m'],
  ];
  return (
    <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: 24, backgroundColor: c('bg/sunken') }}>
      <article aria-label={name} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 620, margin: '0 auto', padding: '36px 44px 44px', borderRadius: 8, backgroundColor: c('bg/surface'), border: `1px solid ${c('line/default')}` }}>
        <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>Attachment, version 1</span>
        <h3 style={{ ...t('Title/App bar'), color: c('text/default'), margin: 0 }}>{name.replace(/\.[a-z]+$/, '')}</h3>
        <p style={body}>Prepared by the valuation specialist to support the embedded derivative in the convertible note.</p>
        <div style={{ borderRadius: 8, border: `1px solid ${c('line/default')}`, overflow: 'hidden' }}>
          {rows.map(([label, value], i) => (
            <div key={label} style={{ display: 'flex', gap: 12, padding: '10px 14px', borderTop: i ? `1px solid ${c('line/default')}` : undefined }}>
              <span style={{ ...body, color: c('text/secondary'), flex: 1 }}>{label}</span>
              <span style={body}>{value}</span>
            </div>
          ))}
        </div>
        <p style={body}>The conversion feature can be exercised at several dates before maturity, so a lattice model is used in place of Black-Scholes.</p>
      </article>
    </div>
  );
}

/** A row of the filter: a checkbox with its name, and how many tasks it holds. */
const FilterRow = ({ children, count }: { children: ReactNode; count: number }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 30, padding: '0 8px' }}>
    <span style={{ flex: 1, minWidth: 0 }}>{children}</span>
    <CountBadge count={count} />
  </div>
);

/** One step of the item's history: a dot on a line, a title, and when. */
function Step({ title, when, waiting, last, children }: { title: string; when: string; waiting?: boolean; last?: boolean; children?: ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 10, flexShrink: 0, paddingTop: 5 }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, boxSizing: 'border-box', flexShrink: 0, ...(waiting ? { border: `2px solid ${c('ai/default')}` } : { backgroundColor: c('text/default') }) }} />
        {last ? null : <span style={{ flex: 1, width: 2, marginTop: 2, backgroundColor: c('line/default') }} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0, paddingBottom: last ? 0 : 14 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
          <span style={{ ...t('Body/Strong'), color: waiting ? c('ai/text') : c('text/default'), flex: 1 }}>{title}</span>
          <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>{when}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

export function MyWorkPage({ greeting }: { greeting: string }) {
  const [groups, setGroups] = useState(sampleGroups);
  const [view, setView] = useState<View>('all');
  /** Workspaces the list is narrowed to. None picked means all of them. */
  const [picked, setPicked] = useState<string[]>([]);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  /** The note being typed in Request changes, while its dialog is open. */
  const [note, setNote] = useState<string | null>(null);
  /** The memo, open beside the summary and changes. */
  const [docOpen, setDocOpen] = useState(false);
  /** Documents open as tabs in the full view: 'memo', or an attachment's name. They close like the chat tabs. */
  const [tabs, setTabs] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState('memo');
  /** The Attachments list at the bottom of the item: open or folded, and whether it shows them all. */
  const [filesOpen, setFilesOpen] = useState(true);
  const [allFiles, setAllFiles] = useState(false);
  const closeItem = () => (setOpenId(null), setDocOpen(false), setTabs([]), setActiveTab('memo'));
  const openDoc = (id: string) => (setTabs((all) => (all.includes(id) ? all : [...all, id])), setActiveTab(id), setDocOpen(true));
  /** Closing the last tab leaves the full view. */
  const closeTab = (id: string) => {
    const left = tabs.filter((x) => x !== id);
    setTabs(left);
    if (!left.length) setDocOpen(false);
    else if (activeTab === id) setActiveTab(left[left.length - 1]);
  };
  /** Which change is expanded in the open item. One at a time. */
  const [openChange, setOpenChange] = useState<string | null>(changes[0].title);

  // Only workspaces with something on this list, each with how much, busiest first.
  const allTasks = groups.flatMap((g) => g.tasks);
  const workspaces = [...new Set(allTasks.map((x) => x.workspace))].map((name) => ({ name, count: allTasks.filter((x) => x.workspace === name).length })).sort((a, b) => b.count - a.count);
  const toggle = (name: string, on: boolean) => setPicked((all) => (on ? [...all.filter((x) => x !== name), name] : all.filter((x) => x !== name)));
  const text = query.trim().toLowerCase();
  // The search bar finds a task by its own words, its project or its workspace.
  const shows = (x: Task) => (!picked.length || picked.includes(x.workspace)) && (!text || [x.title, x.project, x.workspace].some((y) => y.toLowerCase().includes(text)));
  const openTask = groups.flatMap((g) => g.tasks).find((x) => x.id === openId);
  /** Sample: the task's own file, plus what it was checked against. */
  const files = openTask?.file ? [openTask.file, 'Q3 valuation report.pdf', 'Treasury note.pdf', 'Convertible note agreement.pdf', 'Board minutes, September.pdf', 'Prior year memo.pdf'] : [];
  /** Approved, or sent back: either way it's off this person's list. */
  const finish = (id: string) => {
    setGroups((all) => all.map((g) => ({ ...g, tasks: g.tasks.filter((x) => x.id !== id) })));
    closeItem();
    setNote(null);
  };

  const column = (n: 0 | 1) =>
    groups
      // One group on its own goes in the first column, wherever it sits in All.
      .filter((g) => (view === 'all' ? g.column === n : g.id === view && n === 0))
      .map((g) => {
        const tasks = g.tasks.filter(shows);
        const open = !closed.includes(g.id);
        return (
          <section key={g.id} aria-label={g.title} style={{ borderRadius: 10, border: `1px solid ${c('line/default')}`, overflow: 'hidden', backgroundColor: c('bg/surface') }}>
            <ButtonBase
              aria-expanded={open}
              onClick={() => setClosed((ids) => (open ? [...ids, g.id] : ids.filter((x) => x !== g.id)))}
              sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: '12px', height: 36, padding: '0 14px 0 16px', backgroundColor: c('bg/sunken'), '&.Mui-focusVisible': focusRing }}
            >
              <Icon name={g.icon} size={16} />
              <span style={{ ...t('Body/Strong'), color: c('text/default'), flex: 1, textAlign: 'left' }}>{g.title}</span>
              <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>
                {tasks.length} {tasks.length === 1 ? 'Task' : 'Tasks'}
              </span>
              <Icon name={open ? 'expand_more' : 'chevron_right'} size={18} />
            </ButtonBase>
            {open ? (
              <div style={{ padding: '4px 14px 8px 44px' }}>
                {tasks.map((task, i) => (
                  <TaskRow key={task.id} task={task} first={i === 0} open={task.id === openId} onAction={() => task.id === REVIEW && setOpenId(task.id)} />
                ))}
                {tasks.length ? null : <p style={{ ...t('Small/Label'), color: c('text/tertiary'), margin: 0, padding: '14px 0' }}>Nothing here.</p>}
              </div>
            ) : null}
          </section>
        );
      });

  return (
    <main style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: '100%' }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '40px 36px 32px' }}>
        <h1 style={{ ...t('Title/Greeting'), color: c('text/default'), margin: 0 }}>{greeting}</h1>
        <p style={{ ...t('Small/Label'), color: c('text/secondary'), margin: '12px 0 24px' }}>Here’s your focus for today.</p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 24 }}>
          <Segmented aria-label="Kind of work" value={view} onChange={setView} options={views} />
          <span style={{ flex: 1 }} />
          <Input placeholder="Search workspaces and projects" value={query} onChange={(e) => setQuery(e.target.value)} inputProps={{ 'aria-label': 'Search workspaces and projects' }} sx={{ width: 260, maxWidth: '100%' }} />
          <IconButton icon="filter_list" label={picked.length ? `Filter: ${picked.join(', ')}` : 'Filter by workspace'} size="medium" aria-haspopup="dialog" aria-expanded={!!filterAnchor} active={!!filterAnchor || !!picked.length} onClick={(e) => setFilterAnchor(e.currentTarget)} />
        </div>

        {picked.length ? (
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, margin: '-12px 0 20px' }}>
            <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>Showing</span>
            {picked.map((name) => (
              <span key={name} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, height: 24, padding: '0 2px 0 8px', borderRadius: r('sm'), backgroundColor: c('bg/sunken'), ...t('Small/Label strong'), color: c('text/default') }}>
                {name}
                <IconButton icon="close" label={`Stop filtering by ${name}`} iconSize={14} sx={{ width: 20, height: 20 }} onClick={() => toggle(name, false)} />
              </span>
            ))}
            <Button variant="quiet" size="small" onClick={() => setPicked([])}>
              Clear
            </Button>
          </div>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(440px, 100%), 1fr))', gap: 24, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>{column(0)}</div>
          {view === 'all' ? <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>{column(1)}</div> : <div />}
        </div>
      </div>

      {/* Filter: workspaces only. */}
      <Popover
        open={!!filterAnchor}
        anchorEl={filterAnchor}
        onClose={() => setFilterAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: -4, horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 260, maxWidth: 'calc(100vw - 16px)', maxHeight: 'min(420px, calc(100vh - 64px))', display: 'flex', flexDirection: 'column', overflow: 'hidden', backgroundColor: c('bg/raised'), borderRadius: r('lg'), boxShadow: `${fx('Elevation/2 Menu')}, 0 0 0 1px ${c('line/default')}` } } }}
      >
        <span style={{ ...t('Small/Caption'), color: c('text/secondary'), padding: '10px 12px 4px', flexShrink: 0 }}>Workspaces</span>
        <div role="group" aria-label="Workspaces" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '0 4px 6px' }}>
          {workspaces.map((w) => (
            <FilterRow key={w.name} count={w.count}>
              <Checkbox checked={picked.includes(w.name)} onChange={(checked) => toggle(w.name, checked)} label={w.name} />
            </FilterRow>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 12px', borderTop: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
          <span style={{ ...t('Small/Caption'), color: c('text/secondary'), flex: 1 }}>{picked.length ? `${picked.length} of ${workspaces.length} workspaces` : 'Showing all workspaces'}</span>
          <Button variant="text" size="small" disabled={!picked.length} onClick={() => setPicked([])}>
            Clear
          </Button>
        </div>
      </Popover>

      {/* The open item: over the page, which dims behind it. */}
      {openTask ? (
        <>
          <div onClick={closeItem} style={{ position: 'absolute', inset: 0, backgroundColor: c('bg/scrim'), opacity: 0.5 }} />
          <aside aria-label={openTask.title} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: docOpen ? '100%' : 'min(540px, 100%)', display: 'flex', flexDirection: 'column', backgroundColor: c('bg/surface'), borderRadius: r('lg'), boxShadow: `${fx('Elevation/2 Menu')}, 0 0 0 1px ${c('line/default')}` }}>
            {/* Full view only: the tabs, with expand and close. The narrow panel has no bar; its two icons sit beside the title. */}
            {docOpen ? (
              <header style={{ display: 'flex', alignItems: 'center', gap: 8, height: 50, padding: '0 10px 0 12px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
                {/* One tab per open document. Same tab as the chat bar: hover shows its close. */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                  {tabs.map((id) => (
                    <ChatTab key={id} title={id === 'memo' ? openTask.project : id} active={activeTab === id} onSelect={() => setActiveTab(id)} onDismiss={() => closeTab(id)} style={{ flex: '0 1 auto' }} />
                  ))}
                </div>
                <span style={{ flex: 1 }} />
                <IconButton icon={docOpen ? 'close_fullscreen' : 'open_in_full'} label={docOpen ? 'Exit full view' : 'Open full view'} onClick={() => setDocOpen(false)} />
                <IconButton icon="close" label="Close" onClick={closeItem} />
              </header>
            ) : null}

            <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
            {docOpen ? activeTab !== 'memo' ? <AttachmentDocument name={activeTab} /> : <MemoDocument title={openTask.project} /> : null}
            {/* The review: scrolls, with Request changes and Approve held at its bottom. */}
            <div style={{ ...(docOpen ? { width: 440, flexShrink: 0, borderLeft: `1px solid ${c('line/default')}` } : { flex: 1, minWidth: 0 }), display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '22px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <h2 style={{ ...t('Title/App bar'), color: c('text/default'), margin: 0, flex: 1, minWidth: 0 }}>{openTask.title}</h2>
                {docOpen ? null : (
                  <span style={{ display: 'inline-flex', flexShrink: 0, margin: '-4px -12px 0 0' }}>
                    <IconButton icon="open_in_full" label="Open full view" onClick={() => (tabs.length ? setDocOpen(true) : openDoc('memo'))} />
                    <IconButton icon="close" label="Close" onClick={closeItem} />
                  </span>
                )}
              </div>
              {/* The document this task is about: click to open it in the full view. */}
              <ButtonBase
                onClick={() => openDoc('memo')}
                sx={{ display: 'flex', width: 'fit-content', gap: '8px', margin: '8px 0 24px', ...t('Body/Default'), color: c('text/secondary'), borderRadius: r('sm'), '&:hover': { color: c('text/default') }, '&.Mui-focusVisible': focusRing }}
              >
                <Icon name="description" size={14} />
                <span style={{ textDecoration: 'underline', textUnderlineOffset: 3 }}>{openTask.project}</span>
              </ButtonBase>
              <Summary {...summary} />
              <Step title="Maria made 3 changes to section 3" when="2 hours ago">
                <div style={{ borderRadius: 8, border: `1px solid ${c('line/default')}`, overflow: 'hidden' }}>
                  {changes.map((x, i) => {
                    const on = openChange === x.title;
                    const number = x.title.split(' ')[0];
                    return (
                      <div key={x.title} style={{ borderTop: i ? `1px solid ${c('line/default')}` : undefined }}>
                        <ButtonBase
                          aria-expanded={on}
                          onClick={() => setOpenChange(on ? null : x.title)}
                          sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', gap: '8px', height: 40, padding: '0 12px 0 8px', textAlign: 'left', backgroundColor: on ? c('bg/sunken') : 'transparent', '&:hover': { backgroundColor: on ? c('bg/sunken') : state.hover }, '&.Mui-focusVisible': focusRing }}
                        >
                          <Icon name={on ? 'expand_more' : 'chevron_right'} size={18} />
                          <span style={{ ...t('Small/Caption'), color: c('text/secondary'), width: 22, flexShrink: 0 }}>{number}</span>
                          <span style={{ ...t('Body/Strong'), color: c('text/default'), flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.title.slice(number.length + 1)}</span>
                          <ChangeTag>{x.tag}</ChangeTag>
                        </ButtonBase>
                        {on ? (
                          <p style={{ ...t('Body/Default'), color: c('text/default'), margin: 0, padding: '10px 12px 12px 64px' }}>{x.text}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </Step>
              <Step title="Sent to you for review" when="2 hours ago" />
              <Step title="Waiting for your approval" when="Due Friday" waiting last />
            </div>
            {/* Held above the buttons, so the files are in reach however long the review is. */}
            {files.length ? (
              <section aria-label="Attachments" style={{ flexShrink: 0, maxHeight: '45%', overflowY: 'auto', padding: '12px 24px 4px', borderTop: `1px solid ${c('line/default')}` }}>
                <ButtonBase aria-expanded={filesOpen} onClick={() => setFilesOpen((v) => !v)} sx={{ display: 'flex', width: '100%', justifyContent: 'flex-start', height: 28, ...t('Small/Label strong'), color: c('text/secondary'), '&.Mui-focusVisible': focusRing }}>
                  <span style={{ flex: 1, textAlign: 'left' }}>Attachments</span>
                  <Icon name={filesOpen ? 'expand_more' : 'chevron_right'} size={18} />
                </ButtonBase>
                {filesOpen ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 1, margin: '4px -8px 0' }}>
                    {(allFiles ? files : files.slice(0, 4)).map((name) => {
                      const on = docOpen && activeTab === name;
                      return (
                        <ButtonBase key={name} aria-pressed={on} onClick={() => openDoc(name)} sx={{ display: 'flex', justifyContent: 'flex-start', gap: '10px', height: 34, padding: '0 8px', borderRadius: r('sm'), textAlign: 'left', ...t('Body/Default'), color: c('text/default'), backgroundColor: on ? c('bg/sunken') : 'transparent', '&:hover': { backgroundColor: on ? c('bg/sunken') : state.hover }, '&.Mui-focusVisible': focusRing }}>
                          <Icon name="description" size={16} color="text/secondary" />
                          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                        </ButtonBase>
                      );
                    })}
                    {files.length > 4 ? (
                      <ButtonBase onClick={() => setAllFiles((v) => !v)} sx={{ justifyContent: 'flex-start', height: 30, padding: '0 8px', borderRadius: r('sm'), ...t('Small/Label'), color: c('text/secondary'), '&:hover': { backgroundColor: state.hover }, '&.Mui-focusVisible': focusRing }}>
                        {allFiles ? 'Show fewer' : `${files.length - 4} more`}
                      </ButtonBase>
                    ) : null}
                  </div>
                ) : null}
              </section>
            ) : null}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 16px 14px', flexShrink: 0 }}>
              <Button variant="secondary" onClick={() => setNote('')}>
                Request changes
              </Button>
              <Button onClick={() => finish(openTask.id)}>Approve</Button>
            </div>
            </div>
            </div>

          </aside>
        </>
      ) : null}

      <Dialog
        open={note !== null}
        onClose={() => setNote(null)}
        title="Request Changes"
        footer={{ onCancel: () => setNote(null), primary: { label: 'Send', onClick: () => openTask && finish(openTask.id) } }}
      >
        <Input icon={null} autoFocus fullWidth multiline minRows={3} placeholder="Add a note..." value={note ?? ''} onChange={(e) => setNote(e.target.value)} inputProps={{ 'aria-label': 'Note' }} sx={{ height: 'auto', alignItems: 'flex-start', py: '8px' }} />
      </Dialog>
    </main>
  );
}
