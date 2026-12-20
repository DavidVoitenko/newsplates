import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Player, Thumbnail, type PlayerRef } from '@remotion/player';
import { THEME_NAMES, themes, type ThemeName } from '../src';

export type PlateSection = 'Charts' | 'Maps' | 'Market' | 'Cards' | 'Backdrops';

export interface PlateEntry {
  readonly name: string;
  readonly section: PlateSection;
  readonly caption: string;
  readonly durationInFrames: number;
  readonly restFrame: number;
  readonly defaultProps: Record<string, unknown>;
  readonly requiredKeys: readonly string[];
  readonly render: (props: Record<string, unknown>, theme: ThemeName) => ReactNode;
}

type AspectKey = '16:9' | '9:16' | '1:1';

interface AspectSpec {
  readonly key: AspectKey;
  readonly width: number;
  readonly height: number;
}

const ASPECTS: readonly AspectSpec[] = [
  { key: '16:9', width: 1920, height: 1080 },
  { key: '9:16', width: 1080, height: 1920 },
  { key: '1:1', width: 1080, height: 1080 },
];

const SECTIONS: readonly PlateSection[] = ['Charts', 'Maps', 'Market', 'Cards', 'Backdrops'];

const THEME_LABELS: Readonly<Record<ThemeName, string>> = {
  broadsheet: 'Broadsheet',
  wire: 'Wire',
  ledger: 'Ledger',
  night: 'Night',
};

const FPS = 30;
const INSTALL_CMD = 'npm install --allow-git=root github:DavidVoitenko/newsplates';
const GITHUB_URL = 'https://github.com/DavidVoitenko/newsplates';
const MEDIA_FILL_STYLE: CSSProperties = { width: '100%', height: '100%', display: 'block' };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isPrimitive = (value: unknown): boolean =>
  value === null ||
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean';

/** Keep primitive arrays compact so time-series JSON remains easy to read and edit. */
const formatPropsJson = (value: unknown, depth = 0): string => {
  const pad = '  '.repeat(depth);
  const childPad = '  '.repeat(depth + 1);
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (value.every(isPrimitive)) {
      const tokens = value.map((item) => JSON.stringify(item));
      const oneLine = `[${tokens.join(', ')}]`;
      if (oneLine.length <= 76) return oneLine;
      const rows: string[] = [];
      let line = '';
      for (const token of tokens) {
        if (line && line.length + token.length + 2 > 72) {
          rows.push(line);
          line = token;
        } else {
          line = line ? `${line}, ${token}` : token;
        }
      }
      if (line) rows.push(line);
      return `[\n${rows.map((r) => `${childPad}${r}`).join(',\n')}\n${pad}]`;
    }
    const items = value.map((item) => `${childPad}${formatPropsJson(item, depth + 1)}`);
    return `[\n${items.join(',\n')}\n${pad}]`;
  }
  if (isPlainObject(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return '{}';
    const lines = entries.map(
      ([k, v]) => `${childPad}${JSON.stringify(k)}: ${formatPropsJson(v, depth + 1)}`,
    );
    return `{\n${lines.join(',\n')}\n${pad}}`;
  }
  return JSON.stringify(value);
};

type ParseResult =
  | { readonly ok: true; readonly value: Record<string, unknown> }
  | { readonly ok: false; readonly error: string };

const parsePropsJson = (raw: string, entry: PlateEntry): ParseResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { ok: false, error: msg.replace(/\s+/g, ' ').trim() };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Root value must be a JSON object.' };
  }
  for (const key of entry.requiredKeys) {
    if (!(key in parsed) || parsed[key] === null || parsed[key] === undefined) {
      return { ok: false, error: `Missing required field "${key}".` };
    }
  }
  for (const [key, val] of Object.entries(parsed)) {
    if (!(key in entry.defaultProps) || val === undefined) continue;
    const expected = entry.defaultProps[key];
    if (Array.isArray(expected) && !Array.isArray(val)) {
      return { ok: false, error: `Field "${key}" must be an array.` };
    }
    if (isPlainObject(expected) && !isPlainObject(val)) {
      return { ok: false, error: `Field "${key}" must be an object.` };
    }
    if (typeof expected === 'number' && (typeof val !== 'number' || !Number.isFinite(val))) {
      return { ok: false, error: `Field "${key}" must be a finite number.` };
    }
    if (typeof expected === 'boolean' && typeof val !== 'boolean') {
      return { ok: false, error: `Field "${key}" must be a boolean.` };
    }
    if (
      typeof expected === 'string' &&
      key !== 'highlight' &&
      key !== 'featured' &&
      typeof val !== 'string'
    ) {
      return { ok: false, error: `Field "${key}" must be a string.` };
    }
  }
  return { ok: true, value: parsed };
};

const isThemeName = (value: string): value is ThemeName =>
  (THEME_NAMES as readonly string[]).includes(value);

const parseHash = (
  hash: string,
  catalog: readonly PlateEntry[],
): { readonly entry: PlateEntry; readonly theme: ThemeName } => {
  const clean = decodeURIComponent(hash.replace(/^#/, '')).trim();
  const dash = clean.lastIndexOf('-');
  const suffix = dash > 0 ? clean.slice(dash + 1).toLowerCase() : '';
  const theme: ThemeName = isThemeName(suffix) ? suffix : 'broadsheet';
  const rawName = isThemeName(suffix) ? clean.slice(0, dash) : clean;
  const entry =
    catalog.find((item) => item.name.toLowerCase() === rawName.toLowerCase()) ?? catalog[0];
  return { entry, theme };
};

const useReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
};

interface BoundaryProps {
  readonly onError?: (message: string) => void;
  readonly children: ReactNode;
}

interface BoundaryState {
  readonly error: string | null;
}

class StageErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error: error.message || 'Component failed to render.' };
  }

  componentDidCatch(error: Error): void {
    this.props.onError?.(error.message || 'Component failed to render.');
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: '#E8E9E6',
            color: '#111111',
            padding: 72,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 20,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <div
            style={{ fontSize: 32, fontWeight: 700, color: '#C9241D', textTransform: 'uppercase' }}
          >
            Render error
          </div>
          <div style={{ fontSize: 40, lineHeight: 1.25 }}>{this.state.error}</div>
        </div>
      );
    }
    return this.props.children;
  }
}

type StageInputProps = {
  entry: PlateEntry;
  theme: ThemeName;
  plateProps: Record<string, unknown>;
  revision: number;
  onRenderError?: (message: string) => void;
};

const PlateStage = ({ entry, theme, plateProps, revision, onRenderError }: StageInputProps) => (
  <StageErrorBoundary key={`${entry.name}-${revision}`} onError={onRenderError}>
    {entry.render(plateProps, theme)}
  </StageErrorBoundary>
);

const renderPlayerError = ({ error }: { error: Error }): ReactNode => (
  <div
    style={{
      width: '100%',
      height: '100%',
      background: '#E8E9E6',
      color: '#C9241D',
      padding: 24,
      fontFamily: 'ui-monospace, monospace',
      fontSize: 13,
    }}
  >
    {error.message}
  </div>
);

interface PlateTileProps {
  readonly entry: PlateEntry;
  readonly theme: ThemeName;
  readonly active: boolean;
  readonly reducedMotion: boolean;
  readonly onSelect: (entry: PlateEntry) => void;
}

const PlateTile = ({ entry, theme, active, reducedMotion, onSelect }: PlateTileProps) => {
  const tileRef = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [frame, setFrame] = useState(entry.restFrame);

  useEffect(() => {
    const node = tileRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (records) => {
        setVisible(records.some((r) => r.isIntersecting));
      },
      { rootMargin: '320px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const playing = visible && !reducedMotion && (hovered || focused);

  useEffect(() => {
    if (!playing) {
      setFrame(entry.restFrame);
      return;
    }
    let rafId = 0;
    let startTime: number | null = null;
    let lastFrame = -1;
    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const next = Math.floor(((now - startTime) / 1000) * FPS) % entry.durationInFrames;
      if (next !== lastFrame) {
        lastFrame = next;
        setFrame(next);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, entry.durationInFrames, entry.restFrame]);

  const inputProps = useMemo<StageInputProps>(
    () => ({ entry, theme, plateProps: entry.defaultProps, revision: 0 }),
    [entry, theme],
  );

  return (
    <button
      ref={tileRef}
      type="button"
      className="plate-tile"
      aria-current={active ? 'true' : undefined}
      onClick={() => onSelect(entry)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <div className="plate-thumb">
        {visible ? (
          <Thumbnail
            component={PlateStage}
            inputProps={inputProps}
            frameToDisplay={frame}
            durationInFrames={entry.durationInFrames}
            compositionWidth={1920}
            compositionHeight={1080}
            fps={FPS}
            noSuspense
            style={MEDIA_FILL_STYLE}
          />
        ) : (
          <div className="plate-placeholder" style={{ background: themes[theme].paper }} />
        )}
      </div>
      <div className="plate-meta">
        <span className="plate-tile-name">{entry.name}</span>
        {active ? <span className="plate-tile-tag">On stage</span> : null}
      </div>
      <span className="plate-tile-caption">{entry.caption}</span>
    </button>
  );
};

export interface AppProps {
  readonly catalog: readonly PlateEntry[];
}

export const App = ({ catalog }: AppProps) => {
  const initial = useMemo(() => parseHash(window.location.hash, catalog), [catalog]);
  const [activeEntry, setActiveEntry] = useState<PlateEntry>(initial.entry);
  const [theme, setTheme] = useState<ThemeName>(initial.theme);
  const [aspectKey, setAspectKey] = useState<AspectKey>('16:9');
  const [jsonText, setJsonText] = useState<string>(() =>
    formatPropsJson(initial.entry.defaultProps),
  );
  const [validProps, setValidProps] = useState<Record<string, unknown>>(initial.entry.defaultProps);
  const [parseError, setParseError] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [copied, setCopied] = useState(false);

  const reducedMotion = useReducedMotion();
  const playerRef = useRef<PlayerRef>(null);
  const stageRef = useRef<HTMLElement>(null);

  const aspect = ASPECTS.find((item) => item.key === aspectKey) ?? ASPECTS[0];
  const defaultText = useMemo(() => formatPropsJson(activeEntry.defaultProps), [activeEntry]);
  const isDirty = jsonText !== defaultText;

  const grouped = useMemo(
    () =>
      SECTIONS.map((section) => ({
        section,
        items: catalog.filter((item) => item.section === section),
      })),
    [catalog],
  );

  const writeHash = useCallback((name: string, nextTheme: ThemeName, push: boolean) => {
    const target = `#${name}-${nextTheme}`;
    if (window.location.hash === target) return;
    if (push) {
      window.history.pushState(null, '', target);
    } else {
      window.history.replaceState(null, '', target);
    }
  }, []);

  useEffect(() => {
    if (!window.location.hash) {
      writeHash(initial.entry.name, initial.theme, false);
    }
  }, [initial, writeHash]);

  useEffect(() => {
    const sync = () => {
      const parsed = parseHash(window.location.hash, catalog);
      setTheme(parsed.theme);
      setActiveEntry((prev) => {
        if (prev.name === parsed.entry.name) return prev;
        setJsonText(formatPropsJson(parsed.entry.defaultProps));
        setValidProps(parsed.entry.defaultProps);
        setParseError(null);
        setRenderError(null);
        setRevision((r) => r + 1);
        return parsed.entry;
      });
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [catalog]);

  const handleSelectPlate = useCallback(
    (entry: PlateEntry) => {
      setActiveEntry(entry);
      setJsonText(formatPropsJson(entry.defaultProps));
      setValidProps(entry.defaultProps);
      setParseError(null);
      setRenderError(null);
      setRevision((r) => r + 1);
      writeHash(entry.name, theme, true);
      stageRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    },
    [reducedMotion, theme, writeHash],
  );

  const handleThemeChange = useCallback(
    (nextTheme: ThemeName) => {
      setTheme(nextTheme);
      writeHash(activeEntry.name, nextTheme, false);
    },
    [activeEntry.name, writeHash],
  );

  const handleJsonChange = useCallback(
    (nextRaw: string) => {
      setJsonText(nextRaw);
      const checked = parsePropsJson(nextRaw, activeEntry);
      if (checked.ok) {
        setValidProps(checked.value);
        setParseError(null);
        setRenderError(null);
        setRevision((r) => r + 1);
      } else {
        setParseError(checked.error);
      }
    },
    [activeEntry],
  );

  const handleReset = useCallback(() => {
    setJsonText(defaultText);
    setValidProps(activeEntry.defaultProps);
    setParseError(null);
    setRenderError(null);
    setRevision((r) => r + 1);
  }, [activeEntry.defaultProps, defaultText]);

  const handleReplay = useCallback(() => {
    playerRef.current?.seekTo(0);
    playerRef.current?.play();
  }, []);

  const handleCopyInstall = useCallback(() => {
    if (!navigator.clipboard) return;
    navigator.clipboard
      .writeText(INSTALL_CMD)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => {});
  }, []);

  const handleRenderError = useCallback((message: string) => {
    setRenderError(message);
  }, []);

  const playerInputProps = useMemo<StageInputProps>(
    () => ({
      entry: activeEntry,
      theme,
      plateProps: validProps,
      revision,
      onRenderError: handleRenderError,
    }),
    [activeEntry, theme, validProps, revision, handleRenderError],
  );

  const activeError = parseError ?? renderError;
  const durationSec = (activeEntry.durationInFrames / FPS).toFixed(1);

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead-brand">
          <h1 className="masthead-title">newsplates</h1>
          <p className="masthead-deck">Charts, maps, and market plates for Remotion.</p>
        </div>
        <div className="masthead-meta">
          <div className="install-box">
            <code className="install-cmd">{INSTALL_CMD}</code>
            <button type="button" className="install-copy" onClick={handleCopyInstall}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <a className="repo-link" href={GITHUB_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </header>

      <main>
        <section className="hero" ref={stageRef} aria-label="Plate workbench">
          <div className="toolbar">
            <div className="plate-heading">
              <span className="plate-rubric">{activeEntry.section}</span>
              <h2 className="plate-name">{activeEntry.name}</h2>
              <span className="plate-caption">{activeEntry.caption}</span>
            </div>
            <div className="controls">
              <div className="control-group" role="group" aria-label="Theme">
                {THEME_NAMES.map((name) => {
                  const t = themes[name];
                  return (
                    <button
                      key={name}
                      type="button"
                      className="ctrl-btn"
                      aria-pressed={theme === name}
                      onClick={() => handleThemeChange(name)}
                    >
                      <span
                        className="swatch"
                        style={{
                          background: `linear-gradient(90deg, ${t.paper} 62%, ${t.accent} 62%)`,
                        }}
                        aria-hidden="true"
                      />
                      {THEME_LABELS[name]}
                    </button>
                  );
                })}
              </div>
              <div className="control-group" role="group" aria-label="Aspect ratio">
                {ASPECTS.map((spec) => (
                  <button
                    key={spec.key}
                    type="button"
                    className="ctrl-btn ctrl-btn--mono"
                    aria-pressed={aspectKey === spec.key}
                    onClick={() => setAspectKey(spec.key)}
                  >
                    {spec.key}
                  </button>
                ))}
              </div>
              <button type="button" className="replay-btn" onClick={handleReplay}>
                Replay
              </button>
            </div>
          </div>

          <div className="stage-grid">
            <div className="player-well">
              <div className="player-frame" data-aspect={aspect.key}>
                <Player
                  ref={playerRef}
                  key={`${activeEntry.name}-${aspect.key}`}
                  component={PlateStage}
                  inputProps={playerInputProps}
                  durationInFrames={activeEntry.durationInFrames}
                  compositionWidth={aspect.width}
                  compositionHeight={aspect.height}
                  fps={FPS}
                  initialFrame={reducedMotion ? activeEntry.restFrame : 0}
                  autoPlay={!reducedMotion}
                  loop
                  controls
                  clickToPlay
                  spaceKeyToPlayOrPause={false}
                  acknowledgeRemotionLicense
                  noSuspense
                  errorFallback={renderPlayerError}
                  style={MEDIA_FILL_STYLE}
                />
              </div>
            </div>

            <div className="editor-panel">
              <div className="editor-head">
                <label className="editor-label" htmlFor="props-json">
                  Props JSON
                </label>
                <button
                  type="button"
                  className="editor-reset"
                  disabled={!isDirty}
                  onClick={handleReset}
                >
                  Reset
                </button>
              </div>
              <textarea
                id="props-json"
                className="editor-input"
                value={jsonText}
                onChange={(event) => handleJsonChange(event.target.value)}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
              />
              <div
                className={activeError ? 'editor-status editor-status--error' : 'editor-status'}
                role="status"
                aria-live="polite"
                title={activeError ?? undefined}
              >
                {activeError
                  ? activeError
                  : `${isDirty ? 'Edited' : 'Live'} · ${aspect.width}x${aspect.height} · ${FPS} fps · ${durationSec}s`}
              </div>
            </div>
          </div>
        </section>

        <section className="index" aria-label="Component index">
          <div className="index-nav">
            <h2 className="index-title">Index · {catalog.length} plates</h2>
            <nav className="rubric-jumps" aria-label="Rubrics">
              {grouped.map(({ section, items }) => (
                <button
                  key={section}
                  type="button"
                  className="rubric-jump"
                  onClick={() => {
                    document
                      .getElementById(`rubric-${section.toLowerCase()}`)
                      ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                  }}
                >
                  {section}
                  <span className="rubric-jump-count">{items.length}</span>
                </button>
              ))}
            </nav>
          </div>

          {grouped.map(({ section, items }) => (
            <div key={section} id={`rubric-${section.toLowerCase()}`} className="rubric-section">
              <div className="rubric-head">
                <h3 className="rubric-heading">{section}</h3>
                <span className="rubric-count">{items.length} plates</span>
              </div>
              <div className="plate-grid">
                {items.map((entry) => (
                  <PlateTile
                    key={entry.name}
                    entry={entry}
                    theme={theme}
                    active={entry.name === activeEntry.name}
                    reducedMotion={reducedMotion}
                    onSelect={handleSelectPlate}
                  />
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
