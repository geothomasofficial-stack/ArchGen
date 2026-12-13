import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bath,
  BedDouble,
  Box,
  Building2,
  CheckCircle2,
  Circle,
  Compass,
  FolderOpen,
  Home,
  Minus,
  Plus,
  Sofa,
} from 'lucide-react';
import { Blueprint2D } from '../components/Blueprint2D';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { useAuth } from '../context/authUtils';
import { FACING_OPTIONS, ROOF_OPTIONS, SQFT_PER_CENT } from '../data/cadDefaults';
import { generatePreviewLayout } from '../layout/previewSolver';

const STEP_LABELS = [
  { step: 1, num: '01', label: 'Plot' },
  { step: 2, num: '02', label: 'Rooms' },
  { step: 3, num: '03', label: 'Roof' },
  { step: 4, num: '04', label: 'Review' },
];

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

const INITIAL_FORM = {
  title: 'Cedar Ridge Residence',
  step: 1,
  plotWidth: 40,
  plotLength: 60,
  floors: 2,
  facing: 'East',
  bedrooms: 3,
  attachedBaths: 2,
  commonBaths: 1,
  kitchenType: 'open',
  hasPorch: true,
  roofStyle: 'Flat Modern',
  viewMode: '2d',
  zoom: 100,
};

export default function WizardPage() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [widthDraft, setWidthDraft] = useState(String(INITIAL_FORM.plotWidth));
  const [lengthDraft, setLengthDraft] = useState(String(INITIAL_FORM.plotLength));
  const [centsDraft, setCentsDraft] = useState(
    ((INITIAL_FORM.plotWidth * INITIAL_FORM.plotLength) / SQFT_PER_CENT).toFixed(2),
  );
  const [savedProjects, setSavedProjects] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    fetch('/api/projects', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data?.projects)) {
          setSavedProjects(data.projects);
        }
      })
      .catch(() => {
        // Ignore transient network errors when listing saved projects
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const preview = useMemo(() => generatePreviewLayout(form), [form]);
  const plotSqFt = Math.round(form.plotWidth * form.plotLength);
  const centsValue = (plotSqFt / SQFT_PER_CENT).toFixed(2);
  const buildableArea = preview.layout
    ? Math.round(preview.layout.buildable.w * preview.layout.buildable.d)
    : Math.max(0, (form.plotWidth - 4) * (form.plotLength - 5));

  const updateForm = (patch) => {
    setSubmitError('');
    setForm((prev) => {
      const next = { ...prev, ...patch };
      if (next.attachedBaths > next.bedrooms) {
        next.attachedBaths = next.bedrooms;
      }
      return next;
    });
  };

  const handleCentsChange = (val) => {
    setCentsDraft(val);
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return;
    const clampedCents = Math.max(1, Math.min(50, num));
    const targetSqFt = clampedCents * SQFT_PER_CENT;
    const newLength = Math.max(22, Math.min(150, Math.round(targetSqFt / form.plotWidth)));
    setLengthDraft(String(newLength));
    updateForm({ plotLength: newLength });
  };

  const handleGenerateProject = async () => {
    if (preview.error) {
      setSubmitError(preview.error);
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: form.title.trim() || 'Untitled Residence',
          plotWidth: form.plotWidth,
          plotLength: form.plotLength,
          floors: form.floors,
          facing: form.facing,
          bedrooms: form.bedrooms,
          attachedBaths: form.attachedBaths,
          commonBaths: form.commonBaths,
          kitchenType: form.kitchenType,
          hasPorch: form.hasPorch,
          roofStyle: form.roofStyle,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate floor plan.');
      }
      navigate(`/studio?projectId=${data.project.id}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
      <CadNavbar projectName={form.title} roleLabel="Homeowner" />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[420px_1fr] min-h-0">
        {/* LEFT PANEL: 4-STEP HOUSE REQUIREMENT WIZARD */}
        <aside className="bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-[#1E293B] flex flex-col justify-between min-h-0">
          <div className="p-5 flex flex-col gap-5 overflow-y-auto studio-scroll">
            {/* Saved Projects Quick Switcher */}
            {savedProjects.length > 0 && (
              <div className="rounded-md bg-dark-surface-container border border-[#1E293B] p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderOpen className="w-4 h-4 text-[#06B6D4] shrink-0" aria-hidden="true" />
                  <span className="font-label text-[12px] text-dark-on-surface-variant truncate">
                    Saved Plans ({savedProjects.length})
                  </span>
                </div>
                <select
                  aria-label="Open saved project"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) navigate(`/studio?projectId=${e.target.value}`);
                  }}
                  className="rounded bg-dark-surface-container-lowest border border-[#1E293B] px-2 py-1 font-mono text-[11px] text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none max-w-44"
                >
                  <option value="" disabled>
                    Open in Studio...
                  </option>
                  {savedProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.plot_width}×{p.plot_length})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Wizard Header & Stepper Tabs */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9]">
                  House Requirement Wizard
                </h2>
                <span className="font-mono text-[12px] text-[#06B6D4] tabular-nums">
                  Step {form.step} / 4
                </span>
              </div>

              <nav aria-label="Wizard steps" className="grid grid-cols-4 gap-2">
                {STEP_LABELS.map((tab) => {
                  const active = form.step === tab.step;
                  return (
                    <button
                      key={tab.step}
                      type="button"
                      onClick={() => updateForm({ step: tab.step })}
                      className={`flex flex-col items-start gap-1 p-2 rounded bg-dark-surface-container border text-left transition-colors cursor-pointer ${
                        active ? 'border-[#06B6D4]' : 'border-[#1E293B] hover:border-[#06B6D4]'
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

            {/* STEP 1 */}
            {form.step === 1 && (
              <section className="flex flex-col gap-4">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                    Project Name
                  </span>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => updateForm({ title: e.target.value })}
                    placeholder="Cedar Ridge Residence"
                    className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-body text-[14px] text-[#F1F5F9] focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                      Plot Dimensions
                    </h3>
                    <span className="font-mono text-[12px] text-[#06B6D4] tabular-nums">
                      {plotSqFt.toLocaleString()} Sq.Ft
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
                          if (n >= 20 && n <= 150) {
                            const w = Math.round(n);
                            updateForm({ plotWidth: w });
                            setCentsDraft(((w * form.plotLength) / SQFT_PER_CENT).toFixed(2));
                          }
                        }}
                        className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-mono text-[14px] text-[#F1F5F9] focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none tabular-nums"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Plot Length (ft)
                      </span>
                      <input
                        type="number"
                        min={22}
                        max={150}
                        value={lengthDraft}
                        onChange={(e) => {
                          setLengthDraft(e.target.value);
                          const n = Number(e.target.value);
                          if (n >= 22 && n <= 150) {
                            const l = Math.round(n);
                            updateForm({ plotLength: l });
                            setCentsDraft(((form.plotWidth * l) / SQFT_PER_CENT).toFixed(2));
                          }
                        }}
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
                        min="1"
                        max="50"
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
                        {plotSqFt.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </article>

                {/* Floors */}
                <div className="flex flex-col gap-2">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">Floors</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { val: 1, title: 'Ground', sub: '1-floor plan', icon: Home },
                      { val: 2, title: 'G+1', sub: '2-floor massing', icon: Building2 },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const active = form.floors === opt.val;
                      return (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => updateForm({ floors: opt.val })}
                          className={`rounded-md bg-dark-surface-container border p-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                            active ? 'border-[#06B6D4]' : 'border-[#1E293B] hover:border-[#06B6D4]'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                              {opt.title}
                            </span>
                            <span
                              className={`font-body text-[12px] ${
                                active ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                              }`}
                            >
                              {opt.sub}
                            </span>
                          </div>
                          <Icon
                            className={`w-4 h-4 ${active ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'}`}
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Entrance Facing */}
                <div className="flex flex-col gap-2">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Entrance Facing
                  </h3>
                  <div className="grid grid-cols-4 gap-2">
                    {FACING_OPTIONS.map((dir) => {
                      const active = form.facing === dir;
                      return (
                        <button
                          key={dir}
                          type="button"
                          onClick={() => updateForm({ facing: dir })}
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

            {/* STEP 2: ROOM PROGRAM */}
            {form.step === 2 && (
              <section className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Room Program
                  </h3>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Setback margins: 3 ft front, 2 ft sides &amp; rear.
                  </p>
                </div>

                {preview.error && (
                  <div
                    role="alert"
                    className="rounded-md bg-warning/15 border border-warning p-3 flex items-start gap-2 text-[12px] text-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{preview.error}</span>
                  </div>
                )}

                {[
                  {
                    key: 'bedrooms',
                    label: 'Bedrooms',
                    sub: '1 to 5 rectangular bedrooms',
                    min: 1,
                    max: 5,
                    icon: BedDouble,
                  },
                  {
                    key: 'attachedBaths',
                    label: 'Attached Baths',
                    sub: `Max ${form.bedrooms} (1 per bedroom)`,
                    min: 0,
                    max: form.bedrooms,
                    icon: Bath,
                  },
                  {
                    key: 'commonBaths',
                    label: 'Common Baths',
                    sub: 'Shared access from Dining/Hall',
                    min: 0,
                    max: 2,
                    icon: Bath,
                  },
                ].map((cfg) => {
                  const Icon = cfg.icon;
                  const value = form[cfg.key];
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
                            {cfg.sub}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Decrease ${cfg.label}`}
                          disabled={value <= cfg.min}
                          onClick={() => updateForm({ [cfg.key]: Math.max(cfg.min, value - 1) })}
                          className="w-8 h-8 rounded-sm bg-[#1E293B] border border-[#1E293B] text-[#F1F5F9] hover:border-[#06B6D4] hover:text-[#06B6D4] disabled:opacity-40 flex items-center justify-center cursor-pointer"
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
                          onClick={() => updateForm({ [cfg.key]: Math.min(cfg.max, value + 1) })}
                          className="w-8 h-8 rounded-sm bg-[#1E293B] border border-[#1E293B] text-[#F1F5F9] hover:border-[#06B6D4] hover:text-[#06B6D4] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Kitchen Type & Front Sit-Out */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                      Kitchen Layout
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {['open', 'closed'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => updateForm({ kitchenType: k })}
                          className={`rounded py-2 border font-label text-[12px] capitalize cursor-pointer ${
                            form.kitchenType === k
                              ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                              : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4]'
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                      Front Sit-Out
                    </span>
                    <button
                      type="button"
                      onClick={() => updateForm({ hasPorch: !form.hasPorch })}
                      className={`rounded py-2 px-3 border font-label text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        form.hasPorch
                          ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                          : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant'
                      }`}
                    >
                      <Sofa className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{form.hasPorch ? 'Included' : 'No Porch'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 3: ROOF STYLE */}
            {form.step === 3 && (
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
                    const active = form.roofStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateForm({ roofStyle: opt.id })}
                        className={`rounded-md bg-dark-surface-container border p-3 flex flex-col gap-2 text-left transition-colors cursor-pointer ${
                          active ? 'border-[#06B6D4]' : 'border-[#1E293B] hover:border-[#06B6D4]'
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
            {form.step === 4 && (
              <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h3 className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Review &amp; Generate
                  </h3>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Saves your project, solves rectangular room coordinates, and opens the 2D/3D Studio.
                  </p>
                </div>

                <article className="rounded-md bg-dark-surface-container border border-[#1E293B] p-4 flex flex-col gap-4">
                  <dl className="grid grid-cols-2 gap-y-3 gap-x-4">
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Plot Size</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9] tabular-nums">
                        {form.plotWidth} × {form.plotLength} ft
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Configuration</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9]">
                        {form.floors === 2 ? 'G+1' : 'Ground'} / {form.facing}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Rooms</dt>
                      <dd className="font-mono text-[14px] text-[#F1F5F9] tabular-nums">
                        {form.bedrooms}B · {form.attachedBaths + form.commonBaths}Ba ·{' '}
                        {form.kitchenType}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="font-label text-[11px] text-dark-on-surface-variant">Roof Style</dt>
                      <dd className="font-mono text-[13px] text-[#06B6D4]">{form.roofStyle}</dd>
                    </div>
                  </dl>

                  {submitError && (
                    <div
                      role="alert"
                      className="rounded bg-error/15 border border-error px-3 py-2 font-body text-[12px] text-red-300"
                    >
                      {submitError}
                    </div>
                  )}

                  <footer className="pt-3 border-t border-[#1E293B]">
                    <button
                      type="button"
                      disabled={submitting || Boolean(preview.error)}
                      onClick={handleGenerateProject}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[14px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
                    >
                      <Box className="w-4 h-4" aria-hidden="true" />
                      <span>{submitting ? 'Generating Plan...' : 'Generate 2D & 3D Plan'}</span>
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
              disabled={form.step === 1}
              onClick={() => updateForm({ step: Math.max(1, form.step - 1) })}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant font-label text-[13px] font-medium transition-colors ${
                form.step === 1
                  ? 'opacity-50 cursor-not-allowed'
                  : 'hover:border-[#06B6D4] hover:text-[#F1F5F9] cursor-pointer'
              }`}
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            {form.step < 4 && (
              <button
                type="button"
                onClick={() => updateForm({ step: Math.min(4, form.step + 1) })}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </aside>

        {/* RIGHT PANEL: LIVE BLUEPRINT PREVIEW CANVAS + SUMMARY BAR */}
        <section className="flex flex-col min-h-0 bg-dark-surface-container-lowest">
          <div className="relative flex-1 cad-grid-bg overflow-hidden flex items-center justify-center p-6 min-h-125">
            {/* Top-Left Canvas HUD */}
            <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2 z-10">
              <div className="inline-flex rounded bg-dark-surface-container border border-[#1E293B] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => updateForm({ viewMode: '2d' })}
                  className={`px-3 py-1 rounded-sm font-label text-[11px] font-medium transition-colors cursor-pointer ${
                    form.viewMode === '2d'
                      ? 'bg-dark-primary-container text-dark-on-primary-container'
                      : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                  }`}
                >
                  2D Plan
                </button>
                <button
                  type="button"
                  onClick={() => updateForm({ viewMode: '3d' })}
                  className={`px-3 py-1 rounded-sm font-label text-[11px] font-medium transition-colors cursor-pointer ${
                    form.viewMode === '3d'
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
                  LIVE CAD · {form.floors === 2 ? 'G+1' : 'GROUND'}
                </span>
              </div>
            </div>

            {/* Top-Right Canvas Zoom & Compass HUD */}
            <div className="hidden sm:flex absolute top-4 right-4 items-center gap-2 z-10">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B]">
                <Compass className="w-3.5 h-3.5 text-[#06B6D4]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#F1F5F9]">
                  {form.facing.toUpperCase()} FACING
                </span>
              </div>

              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => updateForm({ zoom: Math.max(70, form.zoom - 10) })}
                className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-[#F1F5F9] hover:text-[#06B6D4] hover:border-[#06B6D4] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="font-mono text-[12px] text-dark-on-surface-variant px-1 tabular-nums">
                {form.zoom}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => updateForm({ zoom: Math.min(130, form.zoom + 10) })}
                className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-[#F1F5F9] hover:text-[#06B6D4] hover:border-[#06B6D4] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {form.viewMode === '2d' ? (
              preview.layout ? (
                <Blueprint2D layout={preview.layout} zoom={form.zoom} compact />
              ) : (
                <div className="rounded-md bg-dark-surface-container border border-warning px-5 py-4 font-body text-[13px] text-amber-200 max-w-md text-center">
                  {preview.error}
                </div>
              )
            ) : (
              <div
                style={{ transform: `scale(${form.zoom / 100})` }}
                className="transition-transform duration-150 flex items-center justify-center w-full max-w-2xl"
              >
                <svg viewBox="0 0 640 420" className="w-full h-auto" role="img" aria-label="3D Isometric preview">
                  <polygon points="320,340 500,255 320,170 140,255" fill="#172138" stroke="#06B6D4" strokeWidth="1.5" />
                  <polygon points="140,255 320,340 320,250 140,165" fill="#131C31" stroke="#06B6D4" strokeWidth="1.5" />
                  <polygon points="320,340 500,255 500,165 320,250" fill="#1E293B" stroke="#06B6D4" strokeWidth="1.5" />
                  {form.floors === 2 && (
                    <g>
                      <polygon points="140,165 320,250 320,180 140,95" fill="#172138" stroke="#06B6D4" strokeWidth="1.5" />
                      <polygon points="320,250 500,165 500,95 320,180" fill="#222A3D" stroke="#06B6D4" strokeWidth="1.5" />
                    </g>
                  )}
                  <polygon
                    points={
                      form.floors === 2
                        ? '320,180 500,95 320,30 140,95'
                        : '320,250 500,165 320,100 140,165'
                    }
                    fill="rgba(6, 182, 212, 0.16)"
                    stroke="#06B6D4"
                    strokeWidth="2"
                  />
                  <text x="320" y="380" textAnchor="middle" fill="#06B6D4" fontFamily="Spline Sans Mono, monospace" fontSize="12">
                    {form.floors === 2 ? 'G+1' : 'GROUND'} · {form.roofStyle.toUpperCase()} ROOF
                  </text>
                </svg>
              </div>
            )}

            {/* Bottom Legend & Mandatory Disclaimer */}
            <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 z-10 pointer-events-none">
              <div className="flex items-center gap-3 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B]">
                <span className="font-mono text-[11px] text-dark-on-surface-variant">
                  SETBACKS: 3ft F · 2ft S/R
                </span>
                <span className="h-3 w-px bg-[#1E293B]" aria-hidden="true" />
                <span className="font-mono text-[11px] text-[#06B6D4]">
                  ROOF: {form.roofStyle.toUpperCase()}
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
                  Total Built-Up
                </span>
                <span className="font-mono text-[20px] font-semibold text-[#F1F5F9] tabular-nums">
                  {(preview.layout?.totalSqFt ?? 0).toLocaleString()} Sq.Ft
                </span>
              </div>

              <span className="h-6 w-px bg-[#1E293B]" aria-hidden="true" />

              <div className="flex items-baseline gap-2">
                <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                  Buildable Envelope
                </span>
                <span className="font-mono text-[20px] font-semibold text-[#06B6D4] tabular-nums">
                  {buildableArea.toLocaleString()} Sq.Ft
                </span>
              </div>
            </div>

            <div className="hidden md:flex items-center gap-4">
              <span className="font-mono text-[12px] text-dark-on-surface-variant tabular-nums">
                {centsValue} Cents · {form.floors === 2 ? 'G+1' : 'Ground'} ·{' '}
                {preview.layout?.rooms?.length ?? 0} Rooms
              </span>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
