import ButtonBase, { type ButtonBaseProps } from '@mui/material/ButtonBase';
import { styled } from '@mui/material/styles';
import { forwardRef, type ReactNode } from 'react';
import { c, focusRing, r, state, t } from '../foundations/css';
import { duration } from '../foundations/motion';
import { Icon, LucideIcon, type IconName, type LucideIconName } from '../icons/Icon';
import { IconButton } from './Button';

const rowBase = {
  display: 'flex',
  alignItems: 'center',
  width: '100%',
  borderRadius: r('md'),
  textAlign: 'left' as const,
  justifyContent: 'flex-start',
  transition: `background-color ${duration.fast}ms`,
  '&.Mui-focusVisible': focusRing,
};

const truncate = { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

/* ───────────────────────── Sidebar/Item ───────────────────────── */

/** "lucide/house" is a stroked Lucide glyph; a plain name is a Material Symbols one. Both sets have a "folder" and an "inbox". */
export type SidebarIcon = IconName | `lucide/${LucideIconName}`;

const SidebarItemRoot = styled(ButtonBase, { shouldForwardProp: (p) => p !== 'selected' && p !== 'iconOnly' && p !== 'expandable' })<{
  selected?: boolean;
  iconOnly?: boolean;
  expandable?: boolean;
}>(({ selected, iconOnly, expandable }) => ({
  ...rowBase,
  height: 'var(--size-nav-item)',
  gap: 10,
  // An expandable row keeps its label clear of the 28px chevron.
  padding: iconOnly ? 0 : `0 ${expandable ? 30 : 8}px 0 8px`,
  justifyContent: iconOnly ? 'center' : 'flex-start',
  color: selected ? c('text/default') : c('accent/default'),
  backgroundColor: selected ? state.active : 'transparent',
  // The chevron sits on top of the row, so hovering it counts as hovering the row.
  '&:hover, &:has(+ button:hover)': { backgroundColor: selected ? state.active : state.hover },
  '& .label': { ...t(selected ? 'Small/Label strong' : 'Small/Label'), flex: 1, ...truncate },
}));

export interface SidebarItemProps extends Omit<ButtonBaseProps, 'children'> {
  /** 16px glyph. Pass a name or a node (e.g. <AdvisorIcon size={16} />). */
  icon: SidebarIcon | ReactNode;
  label: string;
  /** Selected = accent tint + 500 + the heavier icon stroke. */
  selected?: boolean;
  /** Collapsed sidebar: only the glyph shows, and the label becomes the accessible name and tooltip. */
  iconOnly?: boolean;
  /** Shows the chevron that opens a destination's sub-list (Repository locations). */
  expandable?: boolean;
  expanded?: boolean;
  onExpandClick?: () => void;
  /** A count after the label (unread Inbox items). Hidden when the sidebar is collapsed. */
  count?: number;
}

function renderSidebarIcon(icon: SidebarIcon | ReactNode, selected?: boolean) {
  if (typeof icon !== 'string') return icon;
  return icon.startsWith('lucide/') ? (
    <LucideIcon name={icon.slice('lucide/'.length) as LucideIconName} size={16} stroke={selected ? 'L' : 'M'} color="text/label" />
  ) : (
    <Icon name={icon as IconName} size={16} color="text/label" />
  );
}

/** Sidebar/Item — a destination: 30px row, 16px glyph, 12.5px label, r-md. */
export const SidebarItem = forwardRef<HTMLButtonElement, SidebarItemProps>(function SidebarItem(
  { icon, label, selected, iconOnly, expandable, expanded, onExpandClick, count, ...rest },
  ref,
) {
  const showChevron = expandable && !iconOnly;
  return (
    // The chevron sits beside the row button, not inside it, so each is its own keyboard stop.
    <div style={{ position: 'relative', width: '100%' }}>
      <SidebarItemRoot
        ref={ref}
        selected={selected}
        iconOnly={iconOnly}
        expandable={showChevron}
        aria-current={selected ? 'page' : undefined}
        aria-label={iconOnly ? label : undefined}
        title={label}
        {...rest}
      >
        {renderSidebarIcon(icon, selected)}
        {iconOnly ? null : <span className="label">{label}</span>}
        {count != null && !iconOnly ? (
          <span
            aria-label={`${count} new`}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, height: 18, minWidth: 18, padding: '0 6px', borderRadius: 999, boxSizing: 'border-box', backgroundColor: c('ai/subtle'), color: c('ai/text'), ...t('Small/Group label') }}
          >
            {count}
          </span>
        ) : null}
      </SidebarItemRoot>
      {showChevron ? (
        <IconButton
          icon={expanded ? 'expand_more' : 'chevron_right'}
          iconSize={16}
          label={expanded ? `Collapse ${label}` : `Expand ${label}`}
          aria-expanded={!!expanded}
          onClick={onExpandClick}
          // No highlight of its own: the row behind it shows the hover (see SidebarItemRoot).
          sx={{ position: 'absolute', right: 0, top: '1px', '&, &:hover, &:active': { backgroundColor: 'transparent', backgroundImage: 'none' } }}
        />
      ) : null}
    </div>
  );
});

/* ───────────────────────── Sidebar/Sub item ───────────────────────── */

const SubItemRoot = styled(ButtonBase, { shouldForwardProp: (p) => p !== 'selected' })<{ selected?: boolean }>(({ selected }) => ({
  ...rowBase,
  height: 28,
  // Full-width row, so hover and selection span the sidebar; the label lines up under its parent's.
  padding: '0 8px 0 34px',
  ...t(selected ? 'Small/Label strong' : 'Small/Label'),
  color: selected ? c('text/default') : c('text/label'),
  backgroundColor: selected ? state.active : 'transparent',
  '&:hover': { backgroundColor: selected ? state.active : state.hover },
}));

/** Sidebar/Sub item — a child of an expanded destination. 28px row. */
export const SidebarSubItem = forwardRef<HTMLButtonElement, Omit<ButtonBaseProps, 'children'> & { label: string; selected?: boolean }>(function SidebarSubItem(
  { label, selected, ...rest },
  ref,
) {
  return (
    <SubItemRoot ref={ref} selected={selected} aria-current={selected ? 'page' : undefined} title={label} {...rest}>
      <span style={truncate}>{label}</span>
    </SubItemRoot>
  );
});

/* ───────────────────────── SidebarCollapse ───────────────────────── */

const CollapseRoot = styled(ButtonBase, { shouldForwardProp: (p) => p !== 'inHeader' })<{ inHeader?: boolean }>(({ inHeader }) => ({
  width: inHeader ? 28 : 30,
  height: 30,
  flexShrink: 0,
  borderRadius: r('md'),
  color: inHeader ? c('text/faint') : c('text/label'),
  '& .visual': { display: 'flex', padding: inHeader ? 6 : 4, borderRadius: inHeader ? r('md') : r('sm'), backgroundColor: inHeader ? 'transparent' : state.hover },
  '&:hover': { color: c('text/label') },
  '&:hover .visual': { backgroundColor: inHeader ? state.hover : state.active },
  '&.Mui-focusVisible': { ...focusRing, color: c('text/label') },
}));

export interface SidebarCollapseProps extends Omit<ButtonBaseProps, 'children'> {
  collapsed?: boolean;
  /** The form drawn in the Sidebar header: 28px wide, 16px glyph, no resting tint. Standalone is 30px with a 14px glyph on a tint. */
  inHeader?: boolean;
}

/** SidebarCollapse — collapses or expands the navigation. */
export const SidebarCollapse = forwardRef<HTMLButtonElement, SidebarCollapseProps>(function SidebarCollapse({ collapsed, inHeader, ...rest }, ref) {
  const label = collapsed ? 'Expand navigation' : 'Collapse navigation';
  return (
    <CollapseRoot ref={ref} inHeader={inHeader} aria-label={label} title={label} {...rest}>
      <span className="visual">
        <LucideIcon name={collapsed ? 'panel-left-open' : 'panel-left-close'} size={inHeader ? 16 : 14} />
      </span>
    </CollapseRoot>
  );
});

/* ───────────────────────── Avatar ───────────────────────── */

export interface AvatarProps {
  initials?: string;
  src?: string;
  /** 24 or 32 (Figma), any number works. */
  size?: number;
  alt?: string;
}

/** Avatar — radius/lg square. Picture when there is one; initials on accent tint otherwise. */
export function Avatar({ initials = '', src, size = 24, alt }: AvatarProps) {
  return (
    <span
      role={src ? undefined : 'img'}
      aria-label={src ? undefined : alt ?? initials}
      style={{
        width: size,
        height: size,
        borderRadius: r('lg'),
        backgroundColor: state.active,
        color: c('text/default'),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        overflow: 'hidden',
        ...(size >= 32 ? t('Body/Strong') : t('Small/Caption')),
      }}
    >
      {src ? <img src={src} alt={alt ?? ''} width={size} height={size} style={{ objectFit: 'cover' }} /> : initials}
    </span>
  );
}

/* ───────────────────────── Sidebar/Account ───────────────────────── */

const AccountRoot = styled(ButtonBase, { shouldForwardProp: (p) => p !== 'compact' })<{ compact?: boolean }>(({ compact }) => ({
  ...rowBase,
  width: compact ? 32 : '100%',
  height: compact ? 32 : 48,
  gap: 10,
  // 38 = the 20px notifications control, its 8px inset and the 10px gap before it.
  padding: compact ? 0 : '8px 38px 8px 8px',
  borderRadius: compact ? r('lg') : r('md'),
  '&:hover': { backgroundColor: state.hover },
}));

export interface SidebarAccountProps extends Omit<ButtonBaseProps, 'children'> {
  name: string;
  organization: string;
  initials?: string;
  /** Collapsed sidebar: notifications above the avatar, no text. */
  compact?: boolean;
  onNotifications?: () => void;
  /** Leave the bell out, where notifications live elsewhere (the Inbox). */
  hideNotifications?: boolean;
}

/** Sidebar/Account — opens the account menu: who is signed in and which organization. Notifications sit at the trailing edge. */
export const SidebarAccount = forwardRef<HTMLButtonElement, SidebarAccountProps>(function SidebarAccount(
  { name, organization, initials, compact, onNotifications, hideNotifications, ...rest },
  ref,
) {
  const notifications = hideNotifications ? null : (
    <ButtonBase
      aria-label="Notifications"
      title="Notifications"
      onClick={onNotifications}
      sx={{
        width: 20,
        height: 20,
        flexShrink: 0,
        borderRadius: r('md'),
        color: c('text/label'),
        ...(compact ? { position: 'relative' } : { position: 'absolute', right: 8, top: 8 }),
        // Drawn at 20px; the target is 28px.
        '&::after': { content: '""', position: 'absolute', inset: '-4px' },
        '&:hover': { backgroundColor: state.active },
        '&.Mui-focusVisible': focusRing,
      }}
    >
      <LucideIcon name="bell" size={16} />
    </ButtonBase>
  );
  const account = (
    <AccountRoot ref={ref} compact={compact} aria-haspopup="menu" aria-label={`${name}, ${organization}, account menu`} title={`${name} · ${organization}`} {...rest}>
      <Avatar initials={initials ?? name.slice(0, 1).toUpperCase()} size={32} />
      {compact ? null : (
        <span style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <span style={{ ...t('Body/Strong'), color: c('text/default'), ...truncate }}>{name}</span>
          <span style={{ ...t('Small/Tooltip'), color: c('text/faint'), ...truncate }}>{organization}</span>
        </span>
      )}
    </AccountRoot>
  );
  return (
    <div style={compact ? { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '8px 0' } : { position: 'relative', width: '100%' }}>
      {compact ? notifications : account}
      {compact ? account : notifications}
    </div>
  );
});

/* ───────────────────────── Tab ───────────────────────── */

const TabRoot = styled(ButtonBase, { shouldForwardProp: (p) => p !== 'selected' })<{ selected?: boolean }>(({ selected }) => ({
  display: 'inline-flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  flexShrink: 0,
  '& .content': {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px 6px',
    ...t(selected ? 'Body/Tab strong' : 'Body/Tab'),
    color: selected ? c('text/default') : c('text/secondary'),
    whiteSpace: 'nowrap',
  },
  '& .indicator': { height: 2, backgroundColor: selected ? c('accent/default') : 'transparent' },
  '&:hover .content': { color: c('text/default') },
  '&.Mui-focusVisible': focusRing,
}));

export interface TabProps extends Omit<ButtonBaseProps, 'children'> {
  label: ReactNode;
  selected?: boolean;
  icon?: IconName;
}

/** Tab — underline tab (13.5px). Selected = text + 2px accent underline. */
export const Tab = forwardRef<HTMLButtonElement, TabProps>(function Tab({ label, selected, icon, ...rest }, ref) {
  return (
    <TabRoot ref={ref} role="tab" aria-selected={!!selected} selected={selected} {...rest}>
      <span className="content">
        {icon ? <Icon name={icon} size={18} /> : null}
        {label}
      </span>
      <span className="indicator" />
    </TabRoot>
  );
});

export interface TabsProps<V extends string> {
  value: V;
  onChange: (value: V) => void;
  tabs: { value: V; label: ReactNode; icon?: IconName }[];
  'aria-label'?: string;
}

/** A row of Tabs (role=tablist). Put it on a bar whose bottom border is line-input / line-default. */
export function Tabs<V extends string>({ value, onChange, tabs, ...aria }: TabsProps<V>) {
  return (
    <div role="tablist" aria-label={aria['aria-label']} style={{ display: 'flex', alignItems: 'flex-end' }}>
      {tabs.map((tab) => (
        <Tab key={tab.value} label={tab.label} icon={tab.icon} selected={tab.value === value} onClick={() => onChange(tab.value)} />
      ))}
    </div>
  );
}

/* ───────────────────────── Conversation item ───────────────────────── */

const ConversationRoot = styled('div', { shouldForwardProp: (p) => p !== 'selected' })<{ selected?: boolean }>(({ selected }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  height: 32,
  width: '100%',
  padding: '0 2px 0 10px',
  borderRadius: r('md'),
  cursor: 'pointer',
  backgroundColor: selected ? state.active : 'transparent',
  '&:hover': { backgroundColor: selected ? state.active : state.hover },
  '&:focus-visible': focusRing,
  '& .title': {
    ...t(selected ? 'Body/Strong' : 'Body/Default'),
    color: c('text/default'),
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    lineHeight: '28px',
  },
  '& .more': { visibility: selected ? 'visible' : 'hidden' },
  '&:hover .more, &:focus-within .more': { visibility: 'visible' },
}));

export interface ConversationItemProps {
  title: string;
  selected?: boolean;
  onSelect?: () => void;
  onMore?: (anchor: HTMLElement) => void;
}

/** Conversation item — the current one is tinted and shows its More menu. */
export function ConversationItem({ title, selected, onSelect, onMore }: ConversationItemProps) {
  return (
    <ConversationRoot
      selected={selected}
      role="option"
      aria-selected={!!selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.();
        }
      }}
    >
      <span className="title">{title}</span>
      <IconButton
        className="more"
        icon="more_horiz"
        label={`More actions for ${title}`}
        onClick={(e) => {
          e.stopPropagation();
          onMore?.(e.currentTarget);
        }}
      />
    </ConversationRoot>
  );
}
