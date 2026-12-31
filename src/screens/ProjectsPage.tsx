import { useState, type CSSProperties, type ReactNode } from 'react';
import { Avatar, Breadcrumb, Button, Checkbox, CountBadge, Dialog, Icon, IconButton, Input, LabelChip, Menu, MenuItem, Pager, Table, TableHeaderCell, TableRow, Tabs, c, t, type LabelTone } from '../ds';

/**
 * Sandbox → Projects (Figma: Core Navigation UX, 2475:48899), built from Praxi DS components.
 * The page goes in the main card, in place of Home. Sample data: nothing is saved.
 */

type Priority = 'High' | 'Medium' | 'Low';
type ReviewState = 'Needs review' | 'In review' | 'Review complete' | 'Locked';
interface Project {
  id: string;
  name: string;
  priority: Priority;
  template: string;
  owner: string;
  flow: string;
  state: ReviewState;
}

const sampleProjects: Project[] = [
  { id: 'q3', name: 'Q3 Close', priority: 'High', template: 'Close checklist', owner: 'Erickson', flow: 'Two-step review', state: 'Needs review' },
  { id: 'lease', name: 'Lease review 2026', priority: 'High', template: 'Lease memo', owner: 'Maria', flow: 'Manager review', state: 'Needs review' },
  { id: 'asc606', name: 'ASC 606 Revenue Review', priority: 'Medium', template: 'Revenue review', owner: 'Angel', flow: 'Two-step review', state: 'Needs review' },
  { id: 'revenue', name: 'Revenue Contracts', priority: 'Medium', template: 'Revenue review', owner: 'Angel', flow: 'Manager review', state: 'In review' },
  { id: 'memo', name: 'Technical Accounting Memo', priority: 'Low', template: 'Technical memo', owner: 'Maria', flow: 'Manager review', state: 'Review complete' },
  { id: 'acme', name: 'Acme lease modification', priority: 'Low', template: 'Lease memo', owner: 'Erickson', flow: 'Manager review', state: 'Locked' },
];

const priorityTone: Record<Priority, LabelTone> = { High: 'red', Medium: 'orange', Low: 'blue' };
const PAGE_SIZE = 20;

type View = 'all' | 'needs-review' | 'complete';
const inView: Record<View, (p: Project) => boolean> = {
  all: () => true,
  'needs-review': (p) => p.state === 'Needs review',
  complete: (p) => p.state === 'Review complete',
};

const cell: CSSProperties = { height: 44, padding: '0 16px', borderBottom: `1px solid ${c('line/row')}`, textAlign: 'left', whiteSpace: 'nowrap', ...t('Body/Default'), color: c('text/secondary') };

/** Review state: only "Needs review" asks for attention, so only it is in strong text. */
function StateChip({ state }: { state: ReviewState }) {
  const strong = state === 'Needs review';
  return <span style={{ display: 'inline-flex', alignItems: 'center', height: 20, padding: '0 8px', borderRadius: 4, backgroundColor: c('bg/sunken'), boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t(strong ? 'Small/Chip' : 'Small/Caption'), color: c(strong ? 'text/default' : 'text/secondary') }}>{state}</span>;
}

const tabLabel = (label: string, count: number): ReactNode => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    {label}
    <CountBadge count={count} />
  </span>
);

export function ProjectsPage({ workspace = 'Sandbox', onWorkspace }: { workspace?: string; onWorkspace?: () => void }) {
  const [projects, setProjects] = useState(sampleProjects);
  const [notice, setNotice] = useState(true);
  const [view, setView] = useState<View>('all');
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState<Priority | null>(null);
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  /** The name being typed in Create project, while its dialog is open. */
  const [creating, setCreating] = useState<string | null>(null);

  const text = query.trim().toLowerCase();
  const rows = projects.filter((p) => inView[view](p) && (!priority || p.priority === priority) && (!text || p.name.toLowerCase().includes(text)));
  const shown = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const picked = shown.filter((p) => selected.includes(p.id)).length;
  const count = (v: View) => projects.filter(inView[v]).length;
  const firstPage = <T,>(set: (value: T) => void) => (value: T) => (set(value), setPage(0));

  return (
    <main style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, height: '100%' }}>
      <header style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 20px', borderBottom: `1px solid ${c('line/default')}`, flexShrink: 0 }}>
        <Breadcrumb items={[{ label: workspace, onClick: onWorkspace }, { label: 'Projects' }]} />
      </header>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 36px 32px' }}>
        {notice ? (
          <div role="note" style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 36, padding: '0 6px 0 12px', marginBottom: 16, borderRadius: 6, boxShadow: `inset 0 0 0 1px ${c('line/default')}`, ...t('Small/Label'), color: c('text/secondary') }}>
            <Icon name="info" size={16} color="text/tertiary" />
            <span>Projects in {workspace} can’t publish.</span>
            <a href="#" onClick={(e) => e.preventDefault()} style={{ ...t('Small/Label strong'), color: c('text/default'), textDecoration: 'underline' }}>
              Move a project to a repository workspace
            </a>
            <span style={{ flex: 1 }} />
            <IconButton icon="close" label="Dismiss" onClick={() => setNotice(false)} />
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <h1 style={{ ...t('Title/Page'), color: c('text/default'), margin: 0, flex: 1 }}>Projects</h1>
          {/* Not wired up yet: the button is shown but does nothing. Put back onClick={() => setCreating('')} to open the dialog below. */}
          <Button>Create project</Button>
        </div>

        <div style={{ borderBottom: `1px solid ${c('line/default')}`, marginBottom: 16 }}>
          <Tabs
            aria-label="Projects by review state"
            value={view}
            onChange={firstPage(setView)}
            tabs={[
              { value: 'all', label: tabLabel('All', count('all')) },
              { value: 'needs-review', label: tabLabel('Needs review', count('needs-review')) },
              { value: 'complete', label: tabLabel('Review complete', count('complete')) },
            ]}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 16 }}>
          <Input placeholder="Search projects" value={query} onChange={(e) => firstPage(setQuery)(e.target.value)} inputProps={{ 'aria-label': 'Search projects' }} sx={{ width: 260, maxWidth: '100%' }} />
          <IconButton icon="filter_list" label={priority ? `Filter: ${priority} priority` : 'Filter'} size="medium" aria-haspopup="menu" aria-expanded={!!filterAnchor} active={!!filterAnchor || !!priority} onClick={(e) => setFilterAnchor(e.currentTarget)} />
          <IconButton icon="more_horiz" label="More" size="medium" />
        </div>

        {/* A real border: the cells' backgrounds would paint over an inset shadow. */}
        <div style={{ borderRadius: 8, overflow: 'hidden', border: `1px solid ${c('line/default')}`, backgroundColor: c('bg/surface') }}>
          <div style={{ overflowX: 'auto' }}>
            <Table
              head={
                <>
                  <TableHeaderCell width={16}>
                    <Checkbox checked={!!shown.length && picked === shown.length} indeterminate={picked > 0 && picked < shown.length} onChange={(on) => setSelected(on ? shown.map((p) => p.id) : [])} />
                  </TableHeaderCell>
                  <TableHeaderCell>Project</TableHeaderCell>
                  <TableHeaderCell>Review priority</TableHeaderCell>
                  <TableHeaderCell>Template</TableHeaderCell>
                  <TableHeaderCell>Owner</TableHeaderCell>
                  <TableHeaderCell>Review flow</TableHeaderCell>
                  <TableHeaderCell>Review state</TableHeaderCell>
                </>
              }
            >
              {shown.map((p) => (
                <TableRow key={p.id}>
                  <td style={{ ...cell, paddingRight: 0 }}>
                    <Checkbox checked={selected.includes(p.id)} onChange={(on) => setSelected((ids) => (on ? [...ids, p.id] : ids.filter((x) => x !== p.id)))} />
                  </td>
                  <td style={{ ...cell, ...t('Body/Strong'), color: c('text/default') }}>{p.name}</td>
                  <td style={cell}>
                    <LabelChip tone={priorityTone[p.priority]}>{p.priority}</LabelChip>
                  </td>
                  <td style={cell}>{p.template}</td>
                  <td style={{ ...cell, color: c('text/default') }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <Avatar initials={p.owner.slice(0, 1)} size={20} alt={p.owner} />
                      {p.owner}
                    </span>
                  </td>
                  <td style={cell}>{p.flow}</td>
                  <td style={cell}>
                    <StateChip state={p.state} />
                  </td>
                </TableRow>
              ))}
              {!shown.length ? (
                <tr>
                  <td colSpan={7} style={{ ...cell, height: 88, textAlign: 'center', color: c('text/tertiary') }}>
                    No projects match.
                  </td>
                </tr>
              ) : null}
            </Table>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: 44, padding: '0 8px 0 16px' }}>
            <span style={{ ...t('Small/Caption'), color: c('text/secondary'), flex: 1 }}>
              {rows.length} {rows.length === 1 ? 'project' : 'projects'}
            </span>
            <span style={{ ...t('Small/Caption'), color: c('text/secondary') }}>{PAGE_SIZE} per page</span>
            <Pager page={page} pageSize={PAGE_SIZE} total={rows.length} onPageChange={setPage} />
          </div>
        </div>
      </div>

      <Menu anchorEl={filterAnchor} open={!!filterAnchor} onClose={() => setFilterAnchor(null)}>
        {([null, 'High', 'Medium', 'Low'] as const).map((x) => (
          <MenuItem
            key={x ?? 'any'}
            selected={x === priority}
            onClick={() => {
              firstPage(setPriority)(x);
              setFilterAnchor(null);
            }}
          >
            {x ? `${x} priority` : 'Any priority'}
          </MenuItem>
        ))}
      </Menu>

      <Dialog
        open={creating !== null}
        onClose={() => setCreating(null)}
        title="Create project"
        subtitle={`A new project in ${workspace}. (Sandbox: nothing is saved.)`}
        footer={{
          onCancel: () => setCreating(null),
          primary: {
            label: 'Create project',
            disabled: !creating?.trim(),
            onClick: () => {
              const name = (creating ?? '').trim();
              setProjects((all) => [{ id: `new-${Date.now()}`, name, priority: 'Low', template: 'Blank', owner: 'Erickson', flow: 'Manager review', state: 'Needs review' }, ...all]);
              setCreating(null);
            },
          },
        }}
      >
        <Input icon={null} autoFocus fullWidth placeholder="Project name" value={creating ?? ''} onChange={(e) => setCreating(e.target.value)} inputProps={{ 'aria-label': 'Project name' }} />
      </Dialog>
    </main>
  );
}
