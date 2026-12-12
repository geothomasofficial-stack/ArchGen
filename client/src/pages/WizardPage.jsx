import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  Circle,
  Compass,
  CookingPot,
  Home,
  Minus,
  Plus,
  Sofa,
  Box,
} from 'lucide-react';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import {
  calculateWizardMetrics,
  FACING_OPTIONS,
  HOUSE_STYLES,
  KITCHEN_STYLES,
  ROOF_OPTIONS,
  SQFT_PER_CENT,
  WIZARD_DEFAULTS,
  WIZARD_ROOM_CONFIGS,
} from '../data/cadDefaults';

const STORAGE_KEY = 'archgen_3d_wizard_project_v1';

const STEP_LABELS = [
  { step: 1, num: '01', label: 'Plot' },
  { step: 2, num: '02', label: 'Rooms' },
  { step: 3, num: '03', label: 'Roof' },
  { step: 4, num: '04', label: 'Review' },
];

const ROOM_ICONS = {
  bedrooms: BedDouble,
  bathrooms: Bath,
  kitchen: CookingPot,
  porch: Sofa,
};

function RoofSchematicSvg({ style, active }) {
  const stroke = active ? '#06B6D4' : '#94A3B8';
  const fill = active ? 'rgba(6,182,212,0.1)' : 'rgba(148,163,184,0.08)';

  if (style === 'Flat Modern') {
    return (
      <svg width="64" height="32" viewBox="0 0 64 32" fill="none" aria-hidden="true">
        <rect x="10" y="12" width="44" height="16" stroke={stroke} strokeWidth="1.5" fill={fill} />
        <line x1="8" y1="12" x2="56" y2="12" stroke={stroke} strokeWidth="2" />
      </svg>
    );
  }
  if (style === 'Gabled') {
    return (
      <svg width="64" height="32" viewBox="0 0 64 32" fill="none" aria-hidden="true">
        <polygon points="32,4 8,16 56,16" stroke={stroke} strokeWidth="1.5" fill={fill} />
        <rect x="12" y="16" width="40" height="12" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  if (style === 'Hip Roof') {
    return (
      <svg width="64" height="32" viewBox="0 0 64 32" fill="none" aria-hidden="true">
        <polygon points="20,6 44,6 56,16 8,16" stroke={stroke} strokeWidth="1.5" fill={fill} />
        <rect x="12" y="16" width="40" height="12" stroke={stroke} strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg width="64" height="32" viewBox="0 0 64 32" fill="none" aria-hidden="true">
      <polyline points="8,6 32,15 56,6" stroke={stroke} strokeWidth="1.8" />
      <rect x="12" y="15" width="40" height="13" stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

function loadInitialWizardState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return WIZARD_DEFAULTS;
    const parsed = JSON.parse(raw);
    return {
      ...WIZARD_DEFAULTS,
      ...parsed,
      width: Math.max(20, Math.min(150, Number(parsed.width) || WIZARD_DEFAULTS.width)),
      length: Math.max(20, Math.min(150, Number(parsed.length) || WIZARD_DEFAULTS.length)),
      zoom: Math.max(70, Math.min(130, Number(parsed.zoom) || WIZARD_DEFAULTS.zoom)),
    };
  } catch {
    return WIZARD_DEFAULTS;
  }
}

export default function WizardPage() {
  const navigate = useNavigate();
  const [state, setState] = useState(loadInitialWizardState);
  const [justSaved, setJustSaved] = useState(false);
  const [widthDraft, setWidthDraft] = useState(String(state.width));
  const [lengthDraft, setLengthDraft] = useState(String(state.length));
  const [centsDraft, setCentsDraft] = useState(
    ((state.width * state.length) / SQFT_PER_CENT).toFixed(2),
  );

  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const metrics = useMemo(() => calculateWizardMetrics(state), [state]);

  useEffect(() => {
    setWidthDraft(String(state.width));
  }, [state.width]);

  useEffect(() => {
    setLengthDraft(String(state.length));
  }, [state.length]);

  useEffect(() => {
    setCentsDraft(metrics.cents);
  }, [metrics.cents]);

  const updateState = useCallback((patch) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSaveProject = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
    setJustSaved(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setJustSaved(false), 1600);
  }, [state]);

  const handleWidthCommit = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) {
      setWidthDraft(String(state.width));
      return;
    }
    const clamped = Math.max(20, Math.min(150, Math.round(num)));
    updateState({ width: clamped });
  };

  const handleLengthCommit = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) {
      setLengthDraft(String(state.length));
      return;
    }
    const clamped = Math.max(20, Math.min(150, Math.round(num)));
    updateState({ length: clamped });
  };

  const handleCentsChange = (val) => {
    setCentsDraft(val);
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return;
    const clampedCents = Math.max(1, Math.min(50, num));
    const targetSqFt = clampedCents * SQFT_PER_CENT;
    const newLength = Math.max(20, Math.min(150, Math.round(targetSqFt / state.width)));
    updateState({ length: newLength });
  };

  const handleGenerate = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
    navigate('/studio');
  };

  const facingCode = state.facing[0].toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
      <CadNavbar
        projectName={state.projectName}
        roleLabel="Homeowner"
        onSaveProject={handleSaveProject}
        justSaved={justSaved}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[420px_1fr] min-h-0">
        {/* LEFT PANEL: 4-STEP HOUSE REQUIREMENT WIZARD */}
        <aside className="bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-[#1E293B] flex flex-col justify-between min-h-0">
          <div className="p-5 flex flex-col gap-6 overflow-y-auto studio-scroll">
            {/* Wizard Header & Stepper Tabs */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9]">
                  House Requirement Wizard
                </h2>
                <span className="font-mono text-[12px] text-[#06B6D4] tabular-nums">
                  Step {state.step} / 4
                </span>
              </div>

              <nav aria-label="Wizard steps" className="grid grid-cols-4 gap-2">
                {STEP_LABELS.map((tab) => {
                  const active = state.step === tab.step;
                  return (
                    <button
                      key={tab.step}
                      type="button"
                      onClick={() => updateState({ step: tab.step })}
                      className={`flex flex-col items-start gap-1 p-2 rounded bg-dark-surface-container border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#06B6D4]'
                          : 'border-[#1E293B] hover:border-[#06B6D4]'
                      }`}
                    >
                      <span
                        className={`font-mono text-[12px] tabular-nums ${
                          active ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                        }`}
                      >
                        {tab.num}
                      </span>
                      <span
                        className={`font-label text-[11px] font-medium ${
                          active ? 'text-[#F1F5F9]' : 'text-dark-on-surface-variant'
                        }`}
                      >
                        {tab.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* STEP 1: PLOT, CENTS CONVERTER, FLOORS, STYLE & FACING */}
            {state.step === 1 && (
              <section className="flex flex-col gap-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                      Plot Dimensions
                    </h3>
                    <span className="font-mono text-[12px] text-[#06B6D4] tabular-nums">
                      {metrics.plotSqFt.toLocaleString()} Sq.Ft
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Plot Width (ft)
                      </span>
                      <input
                        type="number"
                        min={20}
                        max={150}
                        value={widthDraft}
                        onChange={(e) => {
                          setWidthDraft(e.target.value);
                          const n = Number(e.target.value);
                          if (n >= 20 && n <= 150) updateState({ width: Math.round(n) });
                        }}
                        onBlur={(e) => handleWidthCommit(e.target.value)}
                        className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-mono text-[14px] text-[#F1F5F9] focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none tabular-nums"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Plot Length (ft)
                      </span>
                      <input
                        type="number"
                        min={20}
                        max={150}
                        value={lengthDraft}
                        onChange={(e) => {
                          setLengthDraft(e.target.value);
                          const n = Number(e.target.value);
                          if (n >= 20 && n <= 150) updateState({ length: Math.round(n) });
                        }}
                        onBlur={(e) => handleLengthCommit(e.target.value)}
                        className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-mono text-[14px] text-[#F1F5F9] focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none tabular-nums"
                      />
                    </label>
                  </div>
                </div>

                {/* Cents-to-SqFt Converter */}
                <article className="rounded-md bg-dark-surface-container border border-[#1E293B] p-4 flex flex-col gap-2">
                  <header className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <ArrowLeftRight className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
                      <h4 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                        Cents-to-Sq.Ft Converter
                      </h4>
                    </div>
                    <span className="font-mono text-[12px] text-dark-on-surface-variant tabular-nums">
                      1 Cent = 435.6
                    </span>
                  </header>
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 pt-1">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] font-medium text-dark-on-surface-variant">
                        Cents
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.5"
                        max="100"
                        value={centsDraft}
                        onChange={(e) => handleCentsChange(e.target.value)}
                        className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] px-2.5 py-1.5 font-mono text-[14px] text-[#F1F5F9] focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none tabular-nums"
                      />
                    </label>
                    <ArrowRight className="w-4 h-4 text-dark-on-surface-variant mt-4" aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <span className="font-label text-[11px] font-medium text-dark-on-surface-variant">
                        Converted Sq.Ft
                      </span>
                      <div className="rounded bg-[#1E293B] border border-[#1E293B] px-2.5 py-1.5 font-mono text-[14px] text-[#06B6D4] tabular-nums">
                        {metrics.plotSqFt.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Adjusting Cents scales plot length proportionally.
                  </p>
                </article>

                {/* Floors */}
                <div className="flex flex-col gap-2">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">Floors</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => updateState({ floors: 'ground' })}
                      className={`rounded-md bg-dark-surface-container border p-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                        state.floors === 'ground'
                          ? 'border-[#06B6D4]'
                          : 'border-[#1E293B] hover:border-[#06B6D4]'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                          Ground
                        </span>
                        <span
                          className={`font-body text-[12px] ${
                            state.floors === 'ground' ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                          }`}
                        >
                          1-floor plan
                        </span>
                      </div>
                      <Home
                        className={`w-4 h-4 ${
                          state.floors === 'ground' ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => updateState({ floors: 'g1' })}
                      className={`rounded-md bg-dark-surface-container border p-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                        state.floors === 'g1'
                          ? 'border-[#06B6D4]'
                          : 'border-[#1E293B] hover:border-[#06B6D4]'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                          G+1
                        </span>
                        <span
                          className={`font-body text-[12px] ${
                            state.floors === 'g1' ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                          }`}
                        >
                          2-floor massing
                        </span>
                      </div>
                      <Building2
                        className={`w-4 h-4 ${
                          state.floors === 'g1' ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* House Style & Kitchen Style */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-2">
                    <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                      House Style
                    </h3>
                    <div className="flex flex-col gap-1.5">
                      {HOUSE_STYLES.map((styleOpt) => (
                        <button
                          key={styleOpt}
                          type="button"
                          onClick={() => updateState({ houseStyle: styleOpt })}
                          className={`rounded px-3 py-1.5 border text-left font-label text-[12px] transition-colors cursor-pointer ${
                            state.houseStyle === styleOpt
                              ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                              : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
                          }`}
                        >
                          {styleOpt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                      Kitchen Style
                    </h3>
                    <div className="flex flex-col gap-1.5">
                      {KITCHEN_STYLES.map((kStyle) => (
                        <button
                          key={kStyle}
                          type="button"
                          onClick={() => updateState({ kitchenStyle: kStyle })}
                          className={`rounded px-3 py-1.5 border text-left font-label text-[12px] transition-colors cursor-pointer ${
                            state.kitchenStyle === kStyle
                              ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                              : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
                          }`}
                        >
                          {kStyle} Kitchen
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Entrance Facing */}
                <div className="flex flex-col gap-2">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Entrance Facing
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {FACING_OPTIONS.map((dir) => {
                      const active = state.facing === dir;
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => updateState({ facing: dir })}
                          className={`rounded py-2 px-2 border font-label text-[12px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                              : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
                          }`}
                        >
                          {dir}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* STEP 2: ROOM COUNTERS */}
            {state.step === 2 && (
              <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Room Program
                  </h3>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Configure rectangular room counts to update built-up area and zoning.
                  </p>
                </div>

                {metrics.plotTooSmall && (
                  <div
                    role="alert"
                    className="rounded-md bg-warning/15 border border-warning p-3 flex items-start gap-2 text-[12px] text-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Plot buildable area ({metrics.buildableFootprint.toLocaleString()} Sq.Ft) is tight for {state.bedrooms} bedrooms on {state.floors === 'g1' ? '2 floors' : '1 floor'}. Consider enlarging the plot or switching to G+1.
                    </span>
                  </div>
                )}

                <div className="flex flex-col gap-3">
                  {WIZARD_ROOM_CONFIGS.map((cfg) => {
                    const Icon = ROOM_ICONS[cfg.key] || BedDouble;
                    const value = state[cfg.key];
                    return (
                      <div
                        key={cfg.key}
                        role="group"
                        aria-label={cfg.label}
                        className="flex items-center justify-between gap-3 rounded-md bg-dark-surface-container border border-[#1E293B] px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
                          <div className="flex flex-col">
                            <span className="font-label text-[14px] font-medium text-[#F1F5F9]">
                              {cfg.label}
                            </span>
                            <span className="font-body text-[12px] text-dark-on-surface-variant">
                              {cfg.avgLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Decrease ${cfg.label}`}
                            disabled={value <= cfg.min}
                            onClick={() => updateState({ [cfg.key]: Math.max(cfg.min, value - 1) })}
                            className="w-8 h-8 rounded-sm bg-[#1E293B] border border-[#1E293B] text-[#F1F5F9] hover:border-[#06B6D4] hover:text-[#06B6D4] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="w-8 text-center font-mono text-[14px] text-[#F1F5F9] tabular-nums">
                            {value}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase ${cfg.label}`}
                            disabled={value >= cfg.max}
                            onClick={() => updateState({ [cfg.key]: Math.min(cfg.max, value + 1) })}
                            className="w-8 h-8 rounded-sm bg-[#1E293B] border border-[#1E293B] text-[#F1F5F9] hover:border-[#06B6D4] hover:text-[#06B6D4] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* STEP 3: ROOF STYLE SELECTOR */}
            {state.step === 3 && (
              <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Roof Style
                  </h3>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Select structural roof geometry for 3D massing.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {ROOF_OPTIONS.map((opt) => {
                    const active = state.roof === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateState({ roof: opt.id })}
                        className={`rounded-md bg-dark-surface-container border p-3 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#06B6D4]'
                            : 'border-[#1E293B] hover:border-[#06B6D4]'
                        }`}
                      >
                        <div className="h-12 w-full flex items-center justify-center bg-dark-surface-container-lowest rounded-sm border border-[#1E293B]">
                          <RoofSchematicSvg style={opt.id} active={active} />
                        </div>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-title text-[13px] font-semibold text-[#F1F5F9]">
                            {opt.id}
                          </span>
                          {active ? (
                            <CheckCircle2 className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
                          ) : (
                            <Circle className="w-4 h-4 text-dark-on-surface-variant" aria-hidden="true" />
                          )}
                        </div>
                        <span className="font-body text-[12px] text-dark-on-surface-variant">
                          {opt.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* STEP 4: REVIEW & GENERATE */}
            {state.step === 4 && (
              <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Review &amp; Generate
                  </h3>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Verify your spatial brief before generating the 2D floor plan and 3D model.
                  </p>
                </div>

                <article className="rounded-md bg-dark-surface-container border border-[#1E293B] p-4 flex flex-col gap-4">
                  <dl className="grid grid-cols-2 gap-y-3 gap-x-4">
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Plot Size</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9] tabular-nums">
                        {state.width} × {state.length} ft
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Configuration</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9]">
                        {state.floors === 'g1' ? 'G+1' : 'Ground'} / {state.facing}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Rooms</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9] tabular-nums">
                        {state.bedrooms}B · {state.bathrooms}Ba · {state.kitchen}K · {state.porch}P
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Style &amp; Roof</dt>
                      <dd className="font-mono text-[13px] text-[#06B6D4]">
                        {state.houseStyle} · {state.roof}
                      </dd>
                    </div>
                  </dl>

                  <footer className="pt-3 border-t border-[#1E293B]">
                    <button
                      type="button"
                      onClick={handleGenerate}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[14px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
                    >
                      <Box className="w-4 h-4" aria-hidden="true" />
                      <span>Generate 2D &amp; 3D Plan</span>
                    </button>
                  </footer>
                </article>
              </section>
            )}
          </div>

          {/* Wizard Footer Navigation */}
          <div className="p-5 border-t border-[#1E293B] bg-dark-surface-container-low flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              disabled={state.step === 1}
              onClick={() => updateState({ step: Math.max(1, state.step - 1) })}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant font-label text-[13px] font-medium transition-colors ${
                state.step === 1
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:border-[#06B6D4] hover:text-[#F1F5F9] cursor-pointer'
              }`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            {state.step < 4 && (
              <button
                type="button"
                onClick={() => updateState({ step: Math.min(4, state.step + 1) })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </aside>

        {/* RIGHT PANEL: LIVE PREVIEW CANVAS + BOTTOM SUMMARY BAR */}
        <section className="flex flex-col min-h-0 bg-dark-surface-container-lowest">
          <div className="relative flex-1 cad-grid-bg overflow-hidden flex items-center justify-center p-6 min-h-125">
            {/* Top-Left Canvas HUD */}
            <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 z-10">
              <div className="inline-flex rounded bg-dark-surface-container border border-[#1E293B] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => updateState({ viewMode: '2d' })}
                  className={`px-3 py-1 rounded-sm font-label text-[11px] font-medium transition-colors cursor-pointer ${
                    state.viewMode === '2d'
                      ? 'bg-dark-primary-container text-dark-on-primary-container'
                      : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                  }`}
                >
                  2D Plan
                </button>
                <button
                  type="button"
                  onClick={() => updateState({ viewMode: '3d' })}
                  className={`px-3 py-1 rounded-sm font-label text-[11px] font-medium transition-colors cursor-pointer ${
                    state.viewMode === '3d'
                      ? 'bg-dark-primary-container text-dark-on-primary-container'
                      : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                  }`}
                >
                  3D Iso
                </button>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B]">
                <span className="inline-block w-2 h-2 rounded-full bg-[#06B6D4]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#F1F5F9]">
                  LIVE CAD · {state.floors === 'g1' ? 'G+1' : 'GROUND'}
                </span>
              </div>
            </div>

            {/* Top-Right Canvas Zoom & Compass HUD */}
            <div className="hidden sm:flex absolute top-4 right-4 items-center gap-2 z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B]">
                <Compass className="w-3.5 h-3.5 text-[#06B6D4]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#F1F5F9]">
                  {state.facing.toUpperCase()} FACING
                </span>
              </div>

              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => updateState({ zoom: Math.max(70, state.zoom - 10) })}
                className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-[#F1F5F9] hover:text-[#06B6D4] hover:border-[#06B6D4] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-[12px] text-dark-on-surface-variant px-1 tabular-nums">
                {state.zoom}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => updateState({ zoom: Math.min(130, state.zoom + 10) })}
                className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-[#F1F5F9] hover:text-[#06B6D4] hover:border-[#06B6D4] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Interactive SVG Architectural CAD Viewport */}
            <div
              style={{ transform: `scale(${state.zoom / 100})` }}
              className="transition-transform duration-150 flex items-center justify-center w-full max-w-2xl"
            >
              <svg
                viewBox="0 0 640 460"
                className="w-full h-auto"
                role="img"
                aria-label="Live architectural floor plan and massing preview"
              >
                <rect
                  x="80"
                  y="50"
                  width="480"
                  height="350"
                  fill="rgba(15, 23, 42, 0.72)"
                  stroke="#334155"
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                  rx="2"
                />

                {/* Plot Width Dimension Line */}
                <line x1="80" y1="30" x2="560" y2="30" stroke="#06B6D4" strokeWidth="1" />
                <line x1="80" y1="24" x2="80" y2="36" stroke="#06B6D4" strokeWidth="1" />
                <line x1="560" y1="24" x2="560" y2="36" stroke="#06B6D4" strokeWidth="1" />
                <rect x="275" y="18" width="90" height="22" rx="4" fill="#0F172A" stroke="#1E293B" strokeWidth="1" />
                <text x="320" y="33" textAnchor="middle" fill="#06B6D4" fontFamily="Spline Sans Mono, monospace" fontSize="12">
                  {state.width.toFixed(1)} ft
                </text>

                {/* Plot Length Dimension Line */}
                <line x1="56" y1="50" x2="56" y2="400" stroke="#06B6D4" strokeWidth="1" />
                <line x1="50" y1="50" x2="62" y2="50" stroke="#06B6D4" strokeWidth="1" />
                <line x1="50" y1="400" x2="62" y2="400" stroke="#06B6D4" strokeWidth="1" />
                <rect x="16" y="213" width="76" height="22" rx="4" fill="#0F172A" stroke="#1E293B" strokeWidth="1" />
                <text x="54" y="228" textAnchor="middle" fill="#06B6D4" fontFamily="Spline Sans Mono, monospace" fontSize="12">
                  {state.length.toFixed(1)} ft
                </text>

                {state.viewMode === '2d' ? (
                  <g>
                    <rect x="128" y="88" width="384" height="274" fill="#131C31" stroke="#06B6D4" strokeWidth="2" rx="2" />

                    <rect x="136" y="96" width="210" height="156" fill="#172138" stroke="#1E293B" strokeWidth="1.5" />
                    <text x="241" y="170" textAnchor="middle" fill="#F1F5F9" fontFamily="Instrument Sans, sans-serif" fontSize="13" fontWeight="600">
                      LIVING &amp; DINING
                    </text>
                    <text x="241" y="188" textAnchor="middle" fill="#94A3B8" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                      18&apos; × 22&apos;
                    </text>

                    <rect x="136" y="256" width="132" height="98" fill="#172138" stroke="#1E293B" strokeWidth="1.5" />
                    <text x="202" y="302" textAnchor="middle" fill="#F1F5F9" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">
                      KITCHEN ({state.kitchen})
                    </text>
                    <text x="202" y="318" textAnchor="middle" fill="#94A3B8" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                      {state.kitchenStyle.toUpperCase()}
                    </text>

                    <rect
                      x="272"
                      y="256"
                      width="74"
                      height="98"
                      fill="rgba(6, 182, 212, 0.08)"
                      stroke="#06B6D4"
                      strokeWidth="1"
                      strokeDasharray="4 3"
                      style={{ opacity: state.porch > 0 ? 1 : 0.25 }}
                    />
                    <text x="309" y="302" textAnchor="middle" fill="#06B6D4" fontFamily="Instrument Sans, sans-serif" fontSize="11" fontWeight="600">
                      SIT-OUT ({state.porch})
                    </text>
                    <text x="309" y="318" textAnchor="middle" fill="#94A3B8" fontFamily="Spline Sans Mono, monospace" fontSize="10">
                      {state.porch * 110} Sq.Ft
                    </text>

                    <rect x="350" y="96" width="154" height="172" fill="#172138" stroke="#1E293B" strokeWidth="1.5" />
                    <text x="427" y="176" textAnchor="middle" fill="#F1F5F9" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">
                      BEDROOMS ({state.bedrooms})
                    </text>
                    <text x="427" y="194" textAnchor="middle" fill="#94A3B8" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                      {state.bedrooms * 180} Sq.Ft
                    </text>

                    <rect x="350" y="272" width="154" height="82" fill="#172138" stroke="#1E293B" strokeWidth="1.5" />
                    <text x="427" y="310" textAnchor="middle" fill="#F1F5F9" fontFamily="Instrument Sans, sans-serif" fontSize="12" fontWeight="600">
                      BATHS ({state.bathrooms})
                    </text>
                    <text x="427" y="326" textAnchor="middle" fill="#94A3B8" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                      {state.bathrooms * 65} Sq.Ft
                    </text>
                  </g>
                ) : (
                  <g>
                    <polygon points="320,340 500,255 320,170 140,255" fill="#172138" stroke="#06B6D4" strokeWidth="1.5" />
                    <polygon points="140,255 320,340 320,250 140,165" fill="#131C31" stroke="#06B6D4" strokeWidth="1.5" />
                    <polygon points="320,340 500,255 500,165 320,250" fill="#1E293B" stroke="#06B6D4" strokeWidth="1.5" />
                    {state.floors === 'g1' && (
                      <g>
                        <polygon points="140,165 320,250 320,180 140,95" fill="#172138" stroke="#06B6D4" strokeWidth="1.5" />
                        <polygon points="320,250 500,165 500,95 320,180" fill="#222A3D" stroke="#06B6D4" strokeWidth="1.5" />
                      </g>
                    )}
                    <polygon
                      points={
                        state.floors === 'g1'
                          ? '320,180 500,95 320,30 140,95'
                          : '320,250 500,165 320,100 140,165'
                      }
                      fill="rgba(6, 182, 212, 0.16)"
                      stroke="#06B6D4"
                      strokeWidth="2"
                    />
                    <text x="320" y="380" textAnchor="middle" fill="#06B6D4" fontFamily="Spline Sans Mono, monospace" fontSize="12">
                      {state.floors === 'g1' ? 'G+1' : 'GROUND'} · {state.roof.toUpperCase()} ROOF
                    </text>
                  </g>
                )}

                {/* Entrance Direction Marker */}
                <g>
                  <rect x="526" y="206" width="84" height="24" rx="4" fill="#004E5C" stroke="#06B6D4" strokeWidth="1" />
                  <text x="568" y="222" textAnchor="middle" fill="#ACEDFF" fontFamily="Spline Sans Mono, monospace" fontSize="11">
                    ENTRY: {facingCode}
                  </text>
                </g>
              </svg>
            </div>

            {/* Bottom-Left Scale Legend & Disclaimer */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 z-10 pointer-events-none">
              <div className="flex items-center gap-3 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B]">
                <span className="font-mono text-[11px] text-dark-on-surface-variant">GRID: 2 ft / 10 ft</span>
                <span className="h-3 w-px bg-[#1E293B]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#06B6D4]">
                  ROOF: {state.roof.toUpperCase()}
                </span>
              </div>
              <div className="pointer-events-auto">
                <DisclaimerBanner compact />
              </div>
            </div>
          </div>

          {/* BOTTOM SUMMARY BAR */}
          <footer className="min-h-16 shrink-0 bg-dark-surface-container-low border-t border-[#1E293B] px-5 py-2 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-baseline gap-2">
                <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                  Built-Up Area
                </span>
                <span className="font-mono text-[20px] font-semibold text-[#F1F5F9] tabular-nums">
                  {metrics.totalSqFt.toLocaleString()} Sq.Ft
                </span>
              </div>

              <span className="h-6 w-px bg-[#1E293B]" aria-hidden="true" />

              <div className="flex items-baseline gap-2">
                <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                  Buildable Envelope
                </span>
                <span className="font-mono text-[20px] font-semibold text-[#06B6D4] tabular-nums">
                  {metrics.buildableFootprint.toLocaleString()} Sq.Ft
                </span>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-4">
              <span className="font-mono text-[12px] text-dark-on-surface-variant tabular-nums">
                {metrics.cents} Cents · {state.floors === 'g1' ? 'G+1' : 'Ground'} · {metrics.plotCoveragePct}% Footprint Coverage
              </span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
