import ButtonBase from '@mui/material/ButtonBase';
import Divider from '@mui/material/Divider';
import InputBase from '@mui/material/InputBase';
import { styled } from '@mui/material/styles';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { c, focusRing, fx, r, state, t } from '../foundations/css';
import { AdvisorIcon, BrandLockup, Icon, LucideIcon, type IconName } from '../icons/Icon';
import { AdvisorButton, Button, IconButton } from './Button';
import { Switch } from './Inputs';
import { Avatar, SidebarAccount, SidebarCollapse, SidebarItem, SidebarSubItem, type SidebarIcon } from './Navigation';
import { Menu, MenuItem, Tooltip } from './Overlays';

/* ───────────────────────── App bar ───────────────────────── */

export interface AppBarProps {
  title: ReactNode;
  /** Page: 19.6px title. Session: 16px title followed by actions. */
  type?: 'page' | 'session';
  /** Buttons after the title (Session type). */
  actions?: ReactNode;
  /** Right side; defaults to the Advisor button. */
  end?: ReactNode;
}

/** App bar — the bar across the top of a full-height tool (Library, Triage). Raised, 44px. */
export function AppBar({ title, type = 'page', actions, end = <AdvisorButton /> }: AppBarProps) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: type === 'page' ? 12 : 8,
        height: 44,
        padding: type === 'page' ? '0 20px 0 28px' : '0 20px',
        backgroundColor: c('bg/surface'),
        boxShadow: fx('Elevation/1 Raised'),
        position: 'relative',
        zIndex: 1,
      }}
    >
      <span style={{ ...t(type === 'page' ? 'Title/App bar' : 'Title/Session'), color: c('text/default') }}>{title}</span>
      {actions}
      <span style={{ flex: 1 }} />
      {end}
    </div>
  );
}

/* ───────────────────────── Sidebar ───────────────────────── */

export interface SidebarDestination {
  id: string;
  label: string;
  icon: SidebarIcon | 'advisor';
  /** Heading of the group this belongs to. Neighbours with the same group sit together; leave it out for no heading. */
  group?: string;
  /** Sub-list (Repository locations). */
  children?: { id: string; label: string }[];
  /** A count after the label (unread Inbox items). */
  count?: number;
  /** Starts a new section here, with a divider line above it. */
  divider?: boolean;
}

export const defaultDestinations: SidebarDestination[] = [
  { id: 'advisor', label: 'Advisor', icon: 'advisor' },
  { id: 'library', label: 'Library', icon: 'lucide/book-open' },
  { id: 'triage', label: 'Triage', icon: 'lucide/inbox' },
  { id: 'workspaces', label: 'Workspaces', icon: 'lucide/folder' },
  {
    id: 'repository',
    label: 'Repository',
    icon: 'lucide/shield-check',
    children: [
      { id: 'repository/overview', label: 'Overview' },
      { id: 'repository/legal', label: 'Legal' },
      { id: 'repository/finance', label: 'Finance' },
    ],
  },
  { id: 'reporting', label: 'Reporting', icon: 'lucide/chart-no-axes-column' },
];

export interface SidebarProps {
  current: string;
  onNavigate?: (id: string) => void;
  destinations?: SidebarDestination[];
  account: { name: string; organization: string };
  /** Show the Advisor button in the footer (off on the Advisor pages). */
  showAdvisorButton?: boolean;
  onAdvisorClick?: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onNotifications?: () => void;
  /** Leave the bell out of the account row, where notifications live elsewhere (the Inbox). */
  hideNotifications?: boolean;
  onHelp?: () => void;
}

/** Runs of neighbouring destinations that share a group. */
function groupDestinations(destinations: SidebarDestination[]) {
  const groups: { label?: string; divider?: boolean; items: SidebarDestination[] }[] = [];
  for (const d of destinations) {
    const last = groups[groups.length - 1];
    if (last && last.label === d.group && !d.divider) last.items.push(d);
    else groups.push({ label: d.group, divider: d.divider, items: [d] });
  }
  return groups;
}

/** Expanded width: where it starts, and how far its edge can be dragged. */
const SIDEBAR_WIDTH = { start: 210, min: 180, max: 360 } as const;

/** The sidebar's right edge (Figma: Dec 28 deck, "Sidebar toggle"): a line on hover. Click closes or opens the sidebar; drag resizes it. */
const SidebarEdge = styled('div')({
  position: 'absolute',
  top: 0,
  right: 0,
  bottom: 0,
  width: 6,
  zIndex: 1,
  touchAction: 'none',
  outline: 'none',
  '&::after': { content: '""', position: 'absolute', top: 0, right: 0, bottom: 0, width: 2, backgroundColor: c('focus/ring'), opacity: 0, transition: 'opacity 120ms' },
  '&:hover::after, &[data-dragging]::after, &:focus-visible::after': { opacity: 1 },
});

/** Sidebar — the app's only navigation. 210px to start (drag its edge to resize), or 44px collapsed to icons. Fills its container's height and shows its background. */
export function Sidebar({
  current,
  onNavigate,
  destinations = defaultDestinations,
  account,
  showAdvisorButton = false,
  onAdvisorClick,
  collapsed = false,
  onToggleCollapsed,
  onNotifications,
  hideNotifications,
  onHelp,
}: SidebarProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);
  const closeAccount = () => setAccountAnchor(null);
  const [width, setWidth] = useState<number>(SIDEBAR_WIDTH.start);
  const [dragging, setDragging] = useState(false);
  /** A press on the edge: a click unless the pointer moves. */
  const press = useRef<{ x: number; width: number; moved: boolean } | null>(null);
  const resizeTo = (w: number) => setWidth(Math.max(SIDEBAR_WIDTH.min, Math.min(SIDEBAR_WIDTH.max, Math.round(w))));
  const release = (click: boolean) => {
    const p = press.current;
    press.current = null;
    setDragging(false);
    if (click && p && !p.moved) onToggleCollapsed?.();
  };
  const hint = (action: string, how: string) => (
    <span style={{ display: 'flex', gap: 6 }}>
      <span style={{ fontWeight: 500 }}>{action}</span>
      <span style={{ opacity: 0.6 }}>{how}</span>
    </span>
  );

  return (
    <nav
      aria-label="Main"
      style={{ position: 'relative', width: collapsed ? 44 : width, flexShrink: 0, height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxSizing: 'border-box', padding: collapsed ? '6px 0' : '6px 6px 0' }}
    >
      {/* Collapsed, the 6px side inset sits on each part instead, so the scroll area doesn't clip focus rings. */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', flexShrink: 0, height: 46, padding: collapsed ? '8px 6px' : '8px 8px 8px 14px' }}>
        {collapsed ? null : <BrandLockup height={14} />}
        <SidebarCollapse key="collapse" inHeader collapsed={collapsed} onClick={onToggleCollapsed} />
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        {groupDestinations(destinations).map((g, i, all) => (
          <Fragment key={`${g.label ?? ''}-${i}`}>
          {/* Collapsed, every group already has a line above it. */}
          {g.divider && !collapsed ? <div role="separator" style={{ height: 1, margin: '0 10px 6px', backgroundColor: state.line }} /> : null}
          <div
            role={g.label ? 'group' : undefined}
            aria-label={g.label}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              // A divider takes the place of the wide gap between groups.
              ...(collapsed ? { margin: '0 6px', padding: '8px 0 20px', borderTop: `1px solid ${state.line}` } : { padding: `2px 6px ${all[i + 1]?.divider ? 6 : 20}px` }),
            }}
          >
            {g.label && !collapsed ? (
              <span aria-hidden title={g.label} style={{ ...t('Small/Chip'), color: c('text/faint'), padding: '10px 8px 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {g.label}
              </span>
            ) : null}
            {g.items.map((d) => {
              const childIsCurrent = current.startsWith(`${d.id}/`);
              const isOpen = !collapsed && !!d.children && (expanded[d.id] ?? childIsCurrent);
              return (
                <Fragment key={d.id}>
                  <SidebarItem
                    icon={d.icon === 'advisor' ? <AdvisorIcon size={16} /> : d.icon}
                    label={d.label}
                    iconOnly={collapsed}
                    // With its sub-list out of sight, the parent marks where you are.
                    selected={current === d.id || (childIsCurrent && !isOpen)}
                    expandable={!!d.children}
                    expanded={isOpen}
                    onExpandClick={() => setExpanded((s) => ({ ...s, [d.id]: !isOpen }))}
                    // A row with a sub-list also opens and closes it, so the whole row works, not just the chevron.
                    onClick={() => {
                      if (d.children && !collapsed) setExpanded((s) => ({ ...s, [d.id]: !isOpen }));
                      onNavigate?.(d.id);
                    }}
                    count={d.count}
                  />
                  {d.children && isOpen ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '4px 0 2px' }}>
                      {d.children.map((s) => (
                        <SidebarSubItem key={s.id} label={s.label} selected={current === s.id} onClick={() => onNavigate?.(s.id)} />
                      ))}
                    </div>
                  ) : null}
                </Fragment>
              );
            })}
          </div>
          </Fragment>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0, padding: collapsed ? '9px 6px 8px' : '9px 10px 8px 7px' }}>
        {showAdvisorButton && !collapsed ? (
          <div style={{ display: 'flex' }}>
            <AdvisorButton onClick={onAdvisorClick} />
          </div>
        ) : null}
        <SidebarAccount
          compact={collapsed}
          name={account.name}
          organization={account.organization}
          onNotifications={onNotifications}
          hideNotifications={hideNotifications}
          aria-expanded={!!accountAnchor}
          onClick={(e) => setAccountAnchor(e.currentTarget)}
        />
        <Menu anchorEl={accountAnchor} open={!!accountAnchor} onClose={closeAccount} anchorOrigin={{ vertical: 'top', horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}>
          <li style={{ listStyle: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px' }}>
            <Avatar initials={account.name.slice(0, 1)} size={32} />
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ ...t('Body/Strong'), color: c('text/default') }}>{account.name}</span>
              <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>{account.organization}</span>
            </span>
          </li>
          <MenuItem icon="settings" onClick={closeAccount}>
            Settings
          </MenuItem>
          <MenuItem icon="domain" onClick={closeAccount}>
            Switch organization
          </MenuItem>
          {/* The footer no longer has room for Help, so it lives here. */}
          <MenuItem
            icon="help"
            onClick={() => {
              closeAccount();
              onHelp?.();
            }}
          >
            Help
          </MenuItem>
          <MenuItem icon="arrow_back" onClick={closeAccount}>
            Sign out
          </MenuItem>
        </Menu>
      </div>

      <Tooltip
        followCursor
        placement="right"
        title={
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {hint(collapsed ? 'Open' : 'Close', 'Click')}
            {collapsed ? null : hint('Resize', 'Drag')}
          </span>
        }
      >
        <SidebarEdge
          role="separator"
          aria-orientation="vertical"
          aria-label={collapsed ? 'Open sidebar' : 'Close or resize sidebar'}
          aria-valuenow={collapsed ? 44 : width}
          aria-valuemin={SIDEBAR_WIDTH.min}
          aria-valuemax={SIDEBAR_WIDTH.max}
          tabIndex={0}
          data-dragging={dragging || undefined}
          style={{ cursor: collapsed ? 'pointer' : 'col-resize' }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            press.current = { x: e.clientX, width, moved: false };
          }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p || collapsed) return;
            const by = e.clientX - p.x;
            if (!p.moved && Math.abs(by) < 3) return;
            p.moved = true;
            setDragging(true);
            resizeTo(p.width + by);
          }}
          onPointerUp={() => release(true)}
          onPointerCancel={() => release(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggleCollapsed?.();
            } else if (!collapsed && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
              e.preventDefault();
              resizeTo(width + (e.key === 'ArrowLeft' ? -16 : 16));
            }
          }}
        />
      </Tooltip>
    </nav>
  );
}

/* ───────────────────────── Composer ───────────────────────── */

export type Effort = 'quick' | 'standard' | 'detailed';
const efforts: Record<Effort, { label: string; icon: IconName; description: string }> = {
  quick: { label: 'Quick', icon: 'rocket_launch', description: 'Fastest responses with lighter models.' },
  standard: { label: 'Standard', icon: 'sms', description: 'Balanced speed and depth. The most capable models handle drafting.' },
  detailed: { label: 'Detailed', icon: 'biotech', description: 'Deepest reasoning with the most capable models throughout.' },
};

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: (value: string) => void;
  placeholder?: string;
  auto: boolean;
  onAutoChange: (auto: boolean) => void;
  effort: Effort;
  onEffortChange: (e: Effort) => void;
  attachments?: File[];
  onAttach?: (files: File[]) => void;
  onRemoveAttachment?: (index: number) => void;
  /** Disables Send while the Advisor is working. */
  busy?: boolean;
  width?: number | string;
}

/** Composer — the Advisor's input: request text, Attach file, the Auto switch, the effort menu and Send (disabled until there is text). */
export function Composer({
  value,
  onChange,
  onSend,
  placeholder = 'Type request here...',
  auto,
  onAutoChange,
  effort,
  onEffortChange,
  attachments = [],
  onAttach,
  onRemoveAttachment,
  busy,
  width = 712,
}: ComposerProps) {
  const [effortAnchor, setEffortAnchor] = useState<HTMLElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canSend = value.trim().length > 0 && !busy;
  const send = () => canSend && onSend(value.trim());

  return (
    <div
      style={{
        width,
        maxWidth: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        padding: '9px 7px 5px',
        borderRadius: r('lg'),
        backgroundColor: c('bg/surface'),
        boxShadow: `inset 0 0 0 1px ${c('line/soft')}, ${fx('Elevation/Composer')}`,
      }}
    >
      <InputBase
        multiline
        maxRows={10}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            send();
          }
        }}
        placeholder={placeholder}
        inputProps={{ 'aria-label': 'Request' }}
        sx={{ ...t('Body/Reading'), color: c('text/default'), px: '4px', py: 0, '& textarea': { p: 0 }, '& textarea::placeholder': { color: c('text/faint'), opacity: 1 } }}
      />

      {attachments.length ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '0 4px' }}>
          {attachments.map((f, i) => (
            <span key={`${f.name}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 2px 0 8px', borderRadius: 4, boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t('Small/Label'), color: c('text/secondary') }}>
              <Icon name="description" size={14} />
              {f.name}
              <IconButton icon="close" label={`Remove ${f.name}`} iconSize={14} sx={{ width: 20, height: 20 }} onClick={() => onRemoveAttachment?.(i)} />
            </span>
          ))}
        </div>
      ) : null}

      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <IconButton icon={<LucideIcon name="paperclip" />} label="Attach file" size="medium" onClick={() => fileInput.current?.click()} />
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            onAttach?.(Array.from(e.target.files ?? []));
            // Lets the same file be picked again after it was removed.
            e.target.value = '';
          }}
        />
        <Switch checked={auto} onChange={onAutoChange} label="Auto" />
        <span style={{ flex: 1 }} />
        <Button variant="text" size="small" endIcon="arrow_drop_down" aria-haspopup="menu" aria-expanded={!!effortAnchor} aria-label={`Effort: ${efforts[effort].label}`} onClick={(e) => setEffortAnchor(e.currentTarget)}>
          {efforts[effort].label}
        </Button>
        {/* Opens upward: the composer sits at the bottom of a chat. */}
        <Menu
          anchorEl={effortAnchor}
          open={!!effortAnchor}
          onClose={() => setEffortAnchor(null)}
          anchorOrigin={{ vertical: -4, horizontal: 'right' }}
          transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          PaperProps={{ sx: { width: 240, mt: 0 } }}
        >
          {(Object.keys(efforts) as Effort[]).map((e) => (
            <MenuItem
              key={e}
              icon={efforts[e].icon}
              selected={e === effort}
              description={efforts[e].description}
              sx={{ gap: '14px', padding: '8px 12px', whiteSpace: 'normal' }}
              onClick={() => {
                onEffortChange(e);
                setEffortAnchor(null);
              }}
            >
              {efforts[e].label}
            </MenuItem>
          ))}
        </Menu>
        <IconButton icon={<LucideIcon name="arrow-up" />} label="Send" size="medium" disabled={!canSend} onClick={send} />
      </div>
    </div>
  );
}

/* ───────────────────────── Composer/Advisor ───────────────────────── */

export interface AdvisorComposerProps extends ComposerProps {
  projects?: { id: string; name: string }[];
  projectId?: string;
  /** Shows the project button. Leave it out once a chat has started: the scope is fixed after the first message. */
  onProjectChange?: (id: string | undefined) => void;
  /** Adds "Create new project" to the project menu. */
  onCreateProject?: () => void;
}

/** The text buttons under the prompt box (project, mode). */
const ComposerControl = styled(ButtonBase)({
  height: 28,
  minWidth: 0,
  gap: 6,
  padding: '0 6px 0 10px',
  borderRadius: r('sm'),
  ...t('Small/Label strong'),
  color: c('text/label'),
  '&:hover, &[aria-expanded=true]': { backgroundColor: state.hover },
  '&.Mui-focusVisible': focusRing,
});

/** Composer/Advisor (Figma 2071:29927) — the Advisor prompt box, with the project, mode and Auto controls underneath. */
export function AdvisorComposer({
  value,
  onChange,
  onSend,
  placeholder = 'How can I help you today?',
  auto,
  onAutoChange,
  effort,
  onEffortChange,
  attachments = [],
  onAttach,
  onRemoveAttachment,
  busy,
  width = 712,
  projects = [],
  projectId,
  onProjectChange,
  onCreateProject,
}: AdvisorComposerProps) {
  const [effortAnchor, setEffortAnchor] = useState<HTMLElement | null>(null);
  const [projectAnchor, setProjectAnchor] = useState<HTMLElement | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canSend = value.trim().length > 0 && !busy;
  const send = () => canSend && onSend(value.trim());
  const project = projects.find((x) => x.id === projectId);

  return (
    <div style={{ width, maxWidth: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 12,
          minHeight: 112,
          boxSizing: 'border-box',
          padding: '16px 10px 10px',
          borderRadius: 14,
          backgroundColor: c('bg/surface'),
          boxShadow: `inset 0 0 0 1px ${c('line/input')}, ${fx('Elevation/Composer')}`,
        }}
      >
        <InputBase
          multiline
          maxRows={10}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={placeholder}
          inputProps={{ 'aria-label': 'Request' }}
          sx={{ ...t('Body/Reading'), color: c('text/default'), px: '8px', py: 0, '& textarea': { p: 0 }, '& textarea::placeholder': { color: c('text/tertiary'), opacity: 1 } }}
        />

        {attachments.length ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '0 8px' }}>
            {attachments.map((f, i) => (
              <span key={`${f.name}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 2px 0 8px', borderRadius: 4, boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t('Small/Label'), color: c('text/secondary') }}>
                <Icon name="description" size={14} />
                {f.name}
                <IconButton icon="close" label={`Remove ${f.name}`} iconSize={14} sx={{ width: 20, height: 20 }} onClick={() => onRemoveAttachment?.(i)} />
              </span>
            ))}
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <IconButton icon="add" label="Add files or knowledge" onClick={() => fileInput.current?.click()} />
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              onAttach?.(Array.from(e.target.files ?? []));
              // Lets the same file be picked again after it was removed.
              e.target.value = '';
            }}
          />
          <span style={{ flex: 1 }} />
          <IconButton icon="arrow_upward" label="Send" disabled={!canSend} onClick={send} sx={{ borderRadius: '999px', backgroundColor: c('accent/subtle') }} />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 8px 0' }}>
        {onProjectChange ? (
          <ComposerControl aria-haspopup="menu" aria-expanded={!!projectAnchor} onClick={(e) => setProjectAnchor(e.currentTarget)}>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project?.name ?? 'Choose a project'}</span>
            <Icon name="expand_more" size={18} />
          </ComposerControl>
        ) : null}
        <span style={{ flex: 1 }} />
        <ComposerControl aria-haspopup="menu" aria-expanded={!!effortAnchor} aria-label={`Effort: ${efforts[effort].label}`} onClick={(e) => setEffortAnchor(e.currentTarget)}>
          {efforts[effort].label}
          <Icon name="expand_more" size={18} />
        </ComposerControl>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '0 10px 0 8px' }}>
          <span style={{ ...t('Small/Label'), color: c('text/secondary'), cursor: 'default' }} onClick={() => onAutoChange(!auto)}>
            Auto
          </span>
          <Switch checked={auto} onChange={onAutoChange} aria-label="Auto" />
        </span>
      </div>

      <Menu anchorEl={projectAnchor} open={!!projectAnchor} onClose={() => setProjectAnchor(null)} PaperProps={{ sx: { maxWidth: 320, maxHeight: 320 } }}>
        {projects.map((x) => (
          <MenuItem
            key={x.id}
            selected={x.id === projectId}
            // Picking the chosen project again clears it.
            onClick={() => {
              setProjectAnchor(null);
              onProjectChange?.(x.id === projectId ? undefined : x.id);
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <LucideIcon name={x.id === projectId ? 'folder-open' : 'folder'} color="text/secondary" />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</span>
            </span>
          </MenuItem>
        ))}
        {onCreateProject && projects.length ? <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} /> : null}
        {onCreateProject ? (
          <MenuItem
            icon="add"
            onClick={() => {
              setProjectAnchor(null);
              onCreateProject();
            }}
          >
            Create new project
          </MenuItem>
        ) : null}
      </Menu>
      <Menu anchorEl={effortAnchor} open={!!effortAnchor} onClose={() => setEffortAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }} PaperProps={{ sx: { width: 240 } }}>
        {(Object.keys(efforts) as Effort[]).map((e) => (
          <MenuItem
            key={e}
            icon={efforts[e].icon}
            selected={e === effort}
            description={efforts[e].description}
            sx={{ gap: '14px', padding: '8px 12px', whiteSpace: 'normal' }}
            onClick={() => {
              onEffortChange(e);
              setEffortAnchor(null);
            }}
          >
            {efforts[e].label}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}

/* ───────────────────────── Composer group ───────────────────────── */

export interface ComposerGroupProps {
  /** The Composer, at width 100%. */
  children: ReactNode;
  projects?: { id: string; name: string }[];
  /** The project picked for a chat that hasn't started yet. */
  projectId?: string;
  /** Shows the project row, for a chat with no messages yet. Leave it out once the chat has started: its project is then permanent and shown in the header. */
  onProjectChange?: (id: string | undefined) => void;
  /** Adds "Create new project" to the project menu. */
  onCreateProject?: () => void;
}

/** ComposerCTA (Figma 2078:33289) — the 24px button under the composer. */
const ComposerCTA = styled(ButtonBase)({
  height: 24,
  minWidth: 0,
  gap: 6,
  padding: 4,
  borderRadius: r('sm'),
  ...t('Small/Chip'),
  color: c('text/muted'),
  '&:hover, &[aria-expanded=true]': { backgroundColor: state.hover },
  '&.Mui-focusVisible': focusRing,
});

/** Composer group (Figma 2078:32610) — the Composer, and until the first message, the project the chat will start in. */
export function ComposerGroup({ children, projects = [], projectId, onProjectChange, onCreateProject }: ComposerGroupProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const project = onProjectChange && projects.find((x) => x.id === projectId);
  return (
    <div style={{ padding: '0 6px 6px', flexShrink: 0 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: 4, borderRadius: 10, backgroundImage: project ? `linear-gradient(${c('bg/raised')}, ${c('bg/selected')})` : undefined }}>
        {children}
        {onProjectChange ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: project ? '2px 4px 0 6px' : '2px 4px 0' }}>
            <ComposerCTA aria-haspopup="menu" aria-expanded={!!anchor} aria-label={project ? `Project: ${project.name}. Change project` : undefined} onClick={(e) => setAnchor(e.currentTarget)}>
              <LucideIcon name={project ? 'folder-open' : 'plus'} size={14} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project?.name ?? 'Add to Project'}</span>
            </ComposerCTA>
            <span style={{ flex: 1 }} />
            {project ? <IconButton icon={<LucideIcon name="x" size={14} />} label={`Don't use ${project.name}`} sx={{ width: 24, height: 24, color: c('text/muted') }} onClick={() => onProjectChange(undefined)} /> : null}
          </div>
        ) : null}
      </div>
      {onProjectChange ? (
        <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: -4, horizontal: 'left' }} transformOrigin={{ vertical: 'bottom', horizontal: 'left' }} PaperProps={{ sx: { mt: 0, maxWidth: 320, maxHeight: 320 } }}>
          {projects.map((x) => (
            <MenuItem
              key={x.id}
              selected={x.id === projectId}
              onClick={() => {
                setAnchor(null);
                if (x.id !== projectId) onProjectChange(x.id);
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <LucideIcon name={x.id === projectId ? 'folder-open' : 'folder'} color="text/secondary" />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.name}</span>
              </span>
            </MenuItem>
          ))}
          {onCreateProject && projects.length ? <Divider sx={{ my: '4px !important', borderColor: c('line/default') }} /> : null}
          {onCreateProject ? (
            <MenuItem
              icon="add"
              onClick={() => {
                setAnchor(null);
                onCreateProject();
              }}
            >
              Create new project
            </MenuItem>
          ) : null}
        </Menu>
      ) : null}
    </div>
  );
}
