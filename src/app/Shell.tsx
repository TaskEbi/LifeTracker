import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { useProgress, useQuests } from '../data/lt';
import { data } from '../data/store';
import { SECTIONS, SYSTEM_KANJI } from '../domain/sections';
import { SECTION_IDS, type SectionId } from '../data/types';
import { useStore } from '../lib/createStore';
import { accent } from '../ui/i/bits';
import { Icon } from '../ui/i/Icon';
import { RewardOverlay, Toasts } from '../ui/i/Overlays';
import { CelebrationLayer } from '../ui/i/fx/CelebrationLayer';
import { navigate, useRoute, useRouteDir, type RouteName } from './router';
import { openSheet } from './sheets';
import { SheetHost } from './SheetHost';
import { Doors } from './Doors';
import { Home } from '../features/home/Home';
import { FocusPill } from '../features/focus/FocusSheet';
import { Fault } from './Fault';
import { preloadScreens, sectionViews } from './views';
import { loadSectionFonts, type LookId } from './sectionLook';
import { onDemand } from '../lib/onDemand';
import { resolveTheme } from './theme';
import { useSpecialMoments } from './specialMoments';
import { AuraGate } from '../features/game/AuraGate';

const Cabinet = onDemand(() => import('../features/cabinet/CabinetChannel').then((m) => m.default), 'CH09 · opening the cabinet…');

const pad2 = (n: number) => String(n).padStart(2, '0');

function SyncState() {
  const sync = useStore(data, (s) => s.sync);
  const label =
    sync.status === 'local'
      ? 'LOCAL ONLY'
      : sync.status === 'syncing'
        ? 'SYNCING'
        : sync.status === 'offline'
          ? sync.pending
            ? `OFFLINE · ${sync.pending} WAITING`
            : 'OFFLINE'
          : sync.status === 'error'
            ? 'SYNC PROBLEM'
            : sync.pending
              ? `${sync.pending} WAITING`
              : 'SYNCED';
  const on = sync.status === 'idle' && !sync.pending;
  return (
    <span className="i-status__sync" title={sync.error ?? undefined} style={{ '--c': on ? 'var(--ok)' : sync.status === 'error' ? 'var(--warn)' : 'var(--sig)' } as React.CSSProperties}>
      <span className={`i-led${sync.status === 'local' ? '' : ' is-on'}`} />
      {label}
    </span>
  );
}

/** Desktop: a rail with every channel and the shared utilities. */
function Rail({ current, rest }: { current: RouteName; rest: string[] }) {
  const p = useProgress();
  const quests = useQuests();
  const open = quests.daily.quests.filter((q) => !q.doneOn).length;
  const item = (id: RouteName, label: string, glyph: string, extra?: ReactNode, sub: string[] = []) => (
    <button
      key={`${id}/${sub.join('/')}`}
      type="button"
      className="i-rail__item"
      aria-current={current === id && (id === 'home' || rest.join('/') === sub.join('/')) ? 'page' : undefined}
      onClick={() => navigate(id, sub)}
      style={(SECTION_IDS as readonly string[]).includes(id) ? accent(id as never) : undefined}
    >
      <span className="i-rail__code" aria-hidden="true">
        {glyph}
      </span>
      <span>{label}</span>
      {extra && <span className="i-rail__lv">{extra}</span>}
    </button>
  );
  return (
    <nav className="i-rail" aria-label="Channels">
      <div className="i-rail__brand">
        <span>LifeTracker</span>
        <span className="i-rail__badge" data-xp-target="">LV {p.overall.level}</span>
      </div>
      <button type="button" className="i-btn i-btn--sig i-rail__log" onClick={() => openSheet({ type: 'quick' })}>
        <Icon name="plus" /> Log
      </button>
      {item('home', 'Home', SYSTEM_KANJI.home)}
      {item('base', 'Hideout', SYSTEM_KANJI.base)}
      {SECTIONS.map((s) => item(s.id, s.full, s.kanji, `LV ${pad2(p.sections[s.id].level)}`))}
      <div className="i-rail__sep" />
      {item('progress', 'Progress', SYSTEM_KANJI.progress)}
      {item('progress', 'Quests', '任', open ? <span className="i-cmd__badge i-cmd__badge--inline">{open}</span> : undefined, ['quests'])}
      {item('progress', 'Achievements', '紋', undefined, ['achievements'])}
      {item('bucket', 'Bucket list', SYSTEM_KANJI.bucket)}
      {item('hangar', 'Hangar', SYSTEM_KANJI.hangar)}
      {item('album', 'Album', SYSTEM_KANJI.album)}
      {item('motion', 'Motion', SYSTEM_KANJI.motion)}
      {item('atlas', 'Atlas', SYSTEM_KANJI.atlas)}
      <div className="i-rail__sep" />
      {item('calendar', 'Calendar', SYSTEM_KANJI.calendar)}
      {item('tasks', 'Tasks', SYSTEM_KANJI.tasks)}
      {item('log', 'All activity', SYSTEM_KANJI.log)}
      {item('settings', 'Settings', SYSTEM_KANJI.settings)}
      <div style={{ marginTop: 'auto', padding: '8px' }} className="i-status">
        <SyncState />
      </div>
    </nav>
  );
}

/** Phone: Home · Calendar · log · Tasks · Progress, always in thumb reach. */
function CommandBar({ current }: { current: RouteName }) {
  const p = useProgress();
  const quests = useQuests();
  const open = quests.daily.quests.filter((q) => !q.doneOn).length;
  const btn = (id: keyof typeof SYSTEM_KANJI, label: string, badge?: ReactNode) => (
    <button type="button" className="i-cmd__btn" data-xp-target={id === 'progress' ? '' : undefined} aria-current={current === id ? 'page' : undefined} onClick={() => navigate(id)}>
      <span className="i-cmd__k" aria-hidden="true">
        {SYSTEM_KANJI[id]}
      </span>
      <span>{label}</span>
      {badge}
    </button>
  );
  return (
    <nav className="i-cmd" aria-label="Commands">
      <div className="i-cmd__in">
        {btn('home', 'Home')}
        {btn('calendar', 'Cal')}
        <button type="button" className="i-cmd__btn i-cmd__prompt" onClick={() => openSheet({ type: 'quick' })} aria-label="Log something">
          <Icon name="plus" size={26} />
        </button>
        {btn('tasks', 'Tasks')}
        {btn(
          'progress',
          `LV ${p.overall.level}`,
          open > 0 ? (
            <i className="i-cmd__badge" aria-label={`${open} daily quests open`}>
              {open}
            </i>
          ) : undefined,
        )}
      </div>
    </nav>
  );
}

const SYSTEM: { id: keyof typeof SYSTEM_KANJI; label: string }[] = [
  { id: 'progress', label: 'Progress' },
  { id: 'hangar', label: 'Hangar' },
  { id: 'bucket', label: 'Bucket' },
  { id: 'album', label: 'Album' },
  { id: 'motion', label: 'Motion' },
  { id: 'atlas', label: 'Atlas' },
  { id: 'log', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

/** Phone: the channel strip at the top of every section, so any section is one tap away. */
export function ChannelBar({ current }: { current: RouteName }) {
  return (
    <nav className="i-chbar" aria-label="Channels">
      <button type="button" className="i-chbar__btn" aria-current={current === 'home' ? 'page' : undefined} onClick={() => navigate('home')} style={{ '--c': 'var(--sig)' } as React.CSSProperties}>
        <span className="i-chbar__k" aria-hidden="true">
          {SYSTEM_KANJI.home}
        </span>
        <b>Home</b>
      </button>
      {/* the hideout is used most days, so it sits next to Home rather than at the far end */}
      <button type="button" className="i-chbar__btn" aria-current={current === 'base' ? 'page' : undefined} onClick={() => navigate('base')} style={{ '--c': 'var(--sig)' } as React.CSSProperties}>
        <span className="i-chbar__k" aria-hidden="true">
          {SYSTEM_KANJI.base}
        </span>
        <b>Hideout</b>
      </button>
      {SECTIONS.map((s) => (
        <button key={s.id} type="button" className="i-chbar__btn" aria-current={current === s.id ? 'page' : undefined} onClick={() => navigate(s.id)} style={accent(s.id)}>
          <span className="i-chbar__k" aria-hidden="true">
            {s.kanji}
          </span>
          <b>{s.name.slice(0, 7)}</b>
        </button>
      ))}
      <span className="i-chbar__sep" aria-hidden="true" />
      {SYSTEM.map((x) => (
        <button key={x.id} type="button" className="i-chbar__btn" aria-current={current === x.id ? 'page' : undefined} onClick={() => navigate(x.id)} style={{ '--c': 'var(--fg-2)' } as React.CSSProperties}>
          <span className="i-chbar__k" aria-hidden="true">
            {SYSTEM_KANJI[x.id]}
          </span>
          <b>{x.label}</b>
        </button>
      ))}
    </nav>
  );
}

export function StatusBar() {
  return (
    <div className="i-status i-status--end">
      <SyncState />
    </div>
  );
}

/**
 * Inside a section the shell carries data-sect, which switches on that section's own look
 * (features/<section>/theme.css). The browser chrome and page background follow it.
 */
function useSectionLook(sect: LookId | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sect || !ref.current) return;
    loadSectionFonts(sect);
    const bg = getComputedStyle(ref.current).getPropertyValue('--bg').trim();
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    document.body.style.backgroundColor = bg;
    for (const m of metas) m.setAttribute('content', bg);
    return () => {
      document.body.style.backgroundColor = '';
      for (const m of metas) m.setAttribute('content', resolveTheme().bg);
    };
  }, [sect]);
  return ref;
}

export function Shell() {
  useSpecialMoments();
  useEffect(preloadScreens, []);
  const route = useRoute();
  const dir = useRouteDir();
  const View: ComponentType | undefined = route.name === 'home' ? Home : sectionViews[route.name];
  const isCabinet = route.name === 'cabinet';
  const sect = (SECTION_IDS as readonly string[]).includes(route.name) ? (route.name as SectionId) : null;
  // the bucket list, the hideout, the hangar and the album aren't sections but have their own spaces too
  const look: LookId | null = sect ?? (route.name === 'bucket' || route.name === 'base' || route.name === 'album' || route.name === 'hangar' || route.name === 'atlas' ? route.name : null);
  const ref = useSectionLook(look);
  return (
    <div className="i-shell" ref={ref} data-sect={look ?? undefined}>
      <Rail current={route.name} rest={route.rest} />
      {isCabinet ? (
        <div className="i-cabinet-host">
          <Fault>
            <Cabinet />
          </Fault>
        </div>
      ) : (
        <main className="i-main" id="main">
          <div className="i-view" data-dir={dir} key={`${route.name}/${route.rest.join('/')}`} style={(SECTION_IDS as readonly string[]).includes(route.name) ? accent(route.name as never) : undefined}>
            <Fault>{View ? <View /> : <Home />}</Fault>
          </div>
        </main>
      )}
      <CommandBar current={route.name} />
      <FocusPill />
      <SheetHost />
      <Toasts />
      <RewardOverlay />
      {/* decoration: if one of these breaks, it goes quietly and the app carries on */}
      <Fault quiet>
        <CelebrationLayer />
      </Fault>
      <Fault quiet>
        <AuraGate />
      </Fault>
      <Fault quiet>
        <Doors name={route.name} />
      </Fault>
    </div>
  );
}
