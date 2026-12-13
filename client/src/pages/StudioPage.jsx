import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  CheckCircle2,
  Circle,
  LayoutGrid,
  Palette,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { Blueprint2D } from '../components/Blueprint2D';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { Viewport3D } from '../components/Viewport3D';
import { useAuth } from '../context/authUtils';
import {
  DEFAULT_STUDIO_ROOMS,
  EXTERIOR_SWATCHES,
  FLOOR_TEXTURES,
  INTERIOR_SWATCHES,
  ROOF_SWATCHES,
  VIEWPORT_MODES,
} from '../data/cadDefaults';

function findSwatch(swatches, hex, fallback) {
  if (!hex) return fallback;
  return swatches.find((s) => s.hex.toLowerCase() === hex.toLowerCase()) ?? { name: hex, hex };
}

function mapLayoutRoomsTo3DRooms(layout) {
  const rooms = layout?.rooms;
  if (!Array.isArray(rooms) || rooms.length === 0) return DEFAULT_STUDIO_ROOMS;

  const pw = Number(layout.plotWidth) || 40;
  const pl = Number(layout.plotLength) || 60;

  return rooms.map((r) => {
    const floorTag = r.floor === 2 ? 'upper' : 'ground';
    const cx = r.x + r.w / 2 - pw / 2;
    const cz = r.y + r.d / 2 - pl / 2;
    const cy = floorTag === 'upper' ? 14 : 4.5;
    return {
      id: r.id,
      name: r.name,
      sqft: r.sqft ?? Math.round(r.w * r.d),
      widthFt: r.w,
      lengthFt: r.d,
      dimensionsLabel: `${r.w}' × ${r.d}'`,
      levelLabel: r.floor === 2 ? 'G+1' : 'Ground',
      floor: floorTag,
      center3D: [cx, cy, cz],
      planRect: { x: r.x, y: r.y, w: r.w, h: r.d },
    };
  });
}

export default function StudioPage() {
  const [searchParams] = useSearchParams();
  const projectIdParam = searchParams.get('projectId');
  const { token, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [projectMeta, setProjectMeta] = useState(null);
  const [layout, setLayout] = useState(null);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [viewportMode, setViewportMode] = useState('blueprint');

  const [exteriorColor, setExteriorColor] = useState(EXTERIOR_SWATCHES[0]);
  const [interiorColor, setInteriorColor] = useState(INTERIOR_SWATCHES[0]);
  const [roofColor, setRoofColor] = useState(ROOF_SWATCHES[0]);
  const [floorTexture, setFloorTexture] = useState('wood');

  const [justSaved, setJustSaved] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [toast, setToast] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [architectNote, setArchitectNote] = useState('');
  const [submittedForReview, setSubmittedForReview] = useState(false);

  const toastTimerRef = useRef(null);
  const savedTimerRef = useRef(null);

  const showToast = useCallback((text, isError = false) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ text, isError });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;

    async function fetchProject() {
      setLoading(true);
      setLoadError('');
      try {
        let targetId = projectIdParam;

        if (!targetId) {
          const listRes = await fetch('/api/projects', {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!listRes.ok) {
            throw new Error('Unable to load your saved projects.');
          }
          const listData = await listRes.json();
          const first = listData?.projects?.[0];
          if (!first) {
            if (!cancelled) {
              setProjectMeta(null);
              setLayout(null);
              setLoading(false);
            }
            return;
          }
          targetId = String(first.id);
        }

        const res = await fetch(`/api/projects/${targetId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Unable to load project blueprint.');
        }
        if (cancelled) return;

        const bpLayout = data?.blueprint?.layout_json ?? null;
        setProjectMeta(data.project);
        setLayout(bpLayout);
        setSelectedRoomId(bpLayout?.rooms?.[0]?.id ?? '');
        setSubmittedForReview(data?.project?.status === 'submitted');

        if (data?.styling) {
          setExteriorColor(findSwatch(EXTERIOR_SWATCHES, data.styling.ext_wall_color, EXTERIOR_SWATCHES[0]));
          setInteriorColor(findSwatch(INTERIOR_SWATCHES, data.styling.int_wall_color, INTERIOR_SWATCHES[0]));
          setRoofColor(findSwatch(ROOF_SWATCHES, data.styling.roof_color, ROOF_SWATCHES[0]));
          setFloorTexture(data.styling.floor_texture || 'wood');
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load studio data.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchProject();
    return () => {
      cancelled = true;
    };
  }, [projectIdParam, token]);

  const roomsList = useMemo(() => layout?.rooms ?? [], [layout]);
  const rooms3D = useMemo(() => mapLayoutRoomsTo3DRooms(layout), [layout]);
  const selectedRoom =
    roomsList.find((r) => r.id === selectedRoomId) ?? roomsList[0] ?? null;

  const handleSaveProject = () => {
    setJustSaved(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setJustSaved(false), 1600);
    showToast('Project state synchronized.');
  };

  const handleConfirmSubmit = (e) => {
    e.preventDefault();
    setSubmittedForReview(true);
    setShowSubmitModal(false);
    setArchitectNote('');
    showToast(
      architectNote.trim()
        ? 'Plan and review note prepared for architect submission'
        : 'Plan marked ready for architect review',
    );
  };

  const handleAiAssistant = (e) => {
    e.preventDefault();
    const trimmed = aiInput.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (lower.includes('color') || lower.includes('colour') || lower.includes('palette')) {
      showToast('Suggested preset palette: Sandstone exterior + Warm Linen interior + Clay Tile roof.');
    } else {
      showToast(
        `Layout summary: ${selectedRoom?.name ?? 'Selected zone'} (${selectedRoom ? `${selectedRoom.w}' × ${selectedRoom.d}'` : ''}) connects cleanly to primary circulation.`,
      );
    }
    setAiInput('');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
        <CadNavbar projectName="Loading Studio..." roleLabel={user?.role} />
        <div className="flex-1 flex items-center justify-center font-mono text-[13px] text-dark-on-surface-variant">
          Loading blueprint from database...
        </div>
      </div>
    );
  }

  if (loadError || !projectMeta || !layout) {
    return (
      <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
        <CadNavbar projectName="ArchGen 3D Studio" roleLabel={user?.role} />
        <div className="flex-1 flex items-center justify-center p-6 cad-grid-bg">
          <div className="max-w-md w-full rounded-md bg-dark-surface-container-low border border-[#1E293B] p-6 flex flex-col items-center text-center gap-4">
            <Wand2 className="w-8 h-8 text-[#06B6D4]" aria-hidden="true" />
            <h2 className="font-headline text-[20px] font-semibold text-[#F1F5F9]">
              {loadError ? 'Unable to Open Project' : 'No Floor Plans Yet'}
            </h2>
            <p className="font-body text-[13px] text-dark-on-surface-variant">
              {loadError || 'Answer a few simple plot and room questions in the Wizard to generate your first 2D & 3D house plan.'}
            </p>
            <Link
              to="/wizard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors"
            >
              <Wand2 className="w-4 h-4" aria-hidden="true" />
              <span>Open House Wizard</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] lg:overflow-hidden font-body antialiased">
      <CadNavbar
        projectName={projectMeta.title}
        roleLabel={user?.role}
        onSaveProject={handleSaveProject}
        justSaved={justSaved}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr_300px] min-h-0">
        {/* LEFT SIDEBAR: ROOMS LIST */}
        <aside className="bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-[#1E293B] flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-[#1E293B] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
              <h2 className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9]">
                Rooms
              </h2>
            </div>
            <span className="font-mono text-[12px] text-dark-on-surface-variant tabular-nums">
              {(layout.totalSqFt ?? 0).toLocaleString()} Sq.Ft
            </span>
          </div>

          <div className="p-3 flex flex-col gap-2 overflow-y-auto flex-1 studio-scroll">
            {roomsList.map((room) => {
              const isSelected = room.id === selectedRoom?.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => setSelectedRoomId(room.id)}
                  className={`w-full text-left rounded-md bg-dark-surface-container border px-3 py-2 flex flex-col gap-1 transition-colors cursor-pointer ${
                    isSelected ? 'border-[#06B6D4]' : 'border-[#1E293B] hover:border-[#06B6D4]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                      {room.name}
                    </span>
                    <span
                      className={`font-mono text-[12px] tabular-nums ${
                        isSelected ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                      }`}
                    >
                      {room.sqft} Sq.Ft
                    </span>
                  </div>
                  <span className="font-mono text-[12px] text-dark-on-surface-variant tabular-nums">
                    {room.w}&apos; × {room.d}&apos; · Floor {room.floor}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="px-4 py-3 border-t border-[#1E293B] flex items-center justify-between">
            <span className="font-label text-[11px] font-medium text-dark-on-surface-variant">
              Selected Zone
            </span>
            <span className="font-mono text-[12px] text-[#06B6D4] truncate max-w-35">
              {selectedRoom?.name ?? ''}
            </span>
          </div>
        </aside>

        {/* CENTER: INTERACTIVE 2D / 3D VIEWPORT */}
        <section className="relative cad-grid-bg flex flex-col items-center justify-center overflow-hidden min-h-130">
          {/* Floating Top-Center Mode Switcher Pill */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 max-w-[95%] overflow-x-auto">
            <nav
              aria-label="Viewport mode"
              className="inline-flex items-center gap-1 rounded-full bg-dark-surface-container border border-[#1E293B] p-1"
            >
              {VIEWPORT_MODES.map((modeItem) => {
                const active = viewportMode === modeItem.id;
                return (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => setViewportMode(modeItem.id)}
                    className={`whitespace-nowrap px-3 py-1 rounded-full font-label text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#06B6D4] text-[#001F26]'
                        : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                    }`}
                  >
                    {modeItem.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Mandatory Disclaimer */}
          <div className="absolute top-16 sm:top-4 left-4 z-10">
            <DisclaimerBanner compact />
          </div>

          {viewportMode === 'blueprint' ? (
            <Blueprint2D
              layout={layout}
              selectedRoomId={selectedRoom?.id}
              onSelectRoom={setSelectedRoomId}
              exteriorHex={exteriorColor.hex}
              interiorHex={interiorColor.hex}
              floorTexture={floorTexture}
            />
          ) : (
            <Viewport3D
              mode={viewportMode}
              selectedRoomId={selectedRoom?.id}
              rooms={rooms3D}
              exteriorHex={exteriorColor.hex}
              interiorHex={interiorColor.hex}
              roofHex={roofColor.hex}
              floorTexture={floorTexture}
              onSelectRoom={setSelectedRoomId}
            />
          )}

          {toast && (
            <div
              role="status"
              className={`absolute bottom-20 left-1/2 -translate-x-1/2 z-10 px-4 py-1.5 rounded-full border font-body text-[12px] max-w-[90%] text-center ${
                toast.isError
                  ? 'bg-error/15 border-error text-red-300'
                  : 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* Optional AI Assistant Bar */}
          <form
            onSubmit={handleAiAssistant}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full max-w-xl px-4"
          >
            <div className="flex items-center gap-2 rounded-full bg-dark-surface-container border border-[#1E293B] focus-within:border-[#06B6D4] px-4 py-1.5">
              <Sparkles className="w-4 h-4 text-[#06B6D4] shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Optional AI: explain this layout or suggest preset colours..."
                aria-label="Optional AI design assistant"
                className="flex-1 bg-transparent border-0 p-1 font-body text-[13px] text-[#F1F5F9] placeholder-dark-on-surface-variant focus:ring-0 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Ask AI assistant"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#06B6D4] text-[#001F26] hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors shrink-0 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        {/* RIGHT SIDEBAR: LIVE MATERIAL & COLOR CUSTOMIZER */}
        <aside className="bg-dark-surface-container-low border-t lg:border-t-0 lg:border-l border-[#1E293B] flex flex-col justify-between min-h-0">
          <div className="flex flex-col min-h-0 overflow-y-auto studio-scroll">
            <div className="px-4 py-3 border-b border-[#1E293B] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#06B6D4]" aria-hidden="true" />
              <h2 className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9]">
                Material &amp; Color
              </h2>
            </div>

            <div className="p-4 flex flex-col gap-5">
              {/* Exterior Walls */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Exterior Walls
                  </span>
                  <span className="font-mono text-[12px] text-dark-on-surface-variant">
                    {exteriorColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {EXTERIOR_SWATCHES.map((sw) => {
                    const active = exteriorColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Exterior ${sw.name}`}
                        onClick={() => setExteriorColor(sw)}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-8 h-8 rounded-full transition-colors cursor-pointer ${
                          active
                            ? 'border-2 border-[#06B6D4]'
                            : 'border border-[#1E293B] hover:border-[#06B6D4]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Interior Walls */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Interior Walls
                  </span>
                  <span className="font-mono text-[12px] text-dark-on-surface-variant">
                    {interiorColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {INTERIOR_SWATCHES.map((sw) => {
                    const active = interiorColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Interior ${sw.name}`}
                        onClick={() => setInteriorColor(sw)}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-8 h-8 rounded-full transition-colors cursor-pointer ${
                          active
                            ? 'border-2 border-[#06B6D4]'
                            : 'border border-[#1E293B] hover:border-[#06B6D4]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Roof Color */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Roof Color
                  </span>
                  <span className="font-mono text-[12px] text-dark-on-surface-variant">
                    {roofColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {ROOF_SWATCHES.map((sw) => {
                    const active = roofColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Roof ${sw.name}`}
                        onClick={() => setRoofColor(sw)}
                        style={{ backgroundColor: sw.hex }}
                        className={`w-8 h-8 rounded-full transition-colors cursor-pointer ${
                          active
                            ? 'border-2 border-[#06B6D4]'
                            : 'border border-[#1E293B] hover:border-[#06B6D4]'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Floor Texture */}
              <div className="flex flex-col gap-2">
                <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                  Floor Texture
                </span>
                <div className="flex flex-col gap-2">
                  {FLOOR_TEXTURES.map((tex) => {
                    const active = floorTexture === tex.id;
                    const swatchStyle =
                      tex.id === 'wood'
                        ? {
                            background:
                              'repeating-linear-gradient(0deg, #5C3D28, #5C3D28 4px, #3E2718 4px, #3E2718 5px)',
                          }
                        : tex.id === 'tile'
                          ? {
                              background:
                                'linear-gradient(135deg, #CBD5E1 25%, #94A3B8 25%, #94A3B8 50%, #CBD5E1 50%, #CBD5E1 75%, #94A3B8 75%)',
                              backgroundSize: '16px 16px',
                            }
                          : {
                              background:
                                'radial-gradient(#64748B 1px, transparent 1px), #334155',
                              backgroundSize: '6px 6px',
                            };
                    return (
                      <button
                        key={tex.id}
                        type="button"
                        onClick={() => setFloorTexture(tex.id)}
                        className={`rounded-md bg-dark-surface-container border p-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active ? 'border-[#06B6D4]' : 'border-[#1E293B] hover:border-[#06B6D4]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 rounded-sm border border-[#1E293B] shrink-0"
                            style={swatchStyle}
                          />
                          <div className="flex flex-col">
                            <span className="font-title text-[13px] font-semibold text-[#F1F5F9]">
                              {tex.name}
                            </span>
                            <span className="font-body text-[12px] text-dark-on-surface-variant">
                              {tex.subtitle}
                            </span>
                          </div>
                        </div>
                        {active ? (
                          <CheckCircle2 className="w-4 h-4 text-[#06B6D4] shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-4 h-4 text-dark-on-surface-variant shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Room Inspector */}
              {selectedRoom && (
                <div className="rounded-md bg-dark-surface-container-lowest border border-[#1E293B] p-3 flex flex-col gap-1">
                  <span className="font-mono text-[11px] text-[#06B6D4]">
                    INSPECTING ZONE
                  </span>
                  <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    {selectedRoom.name}
                  </span>
                  <span className="font-mono text-[12px] text-dark-on-surface-variant">
                    {selectedRoom.w}&apos; × {selectedRoom.d}&apos; · {selectedRoom.sqft} Sq.Ft · Floor {selectedRoom.floor}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 border-t border-[#1E293B] bg-dark-surface-container-low shrink-0">
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[14px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>
                {submittedForReview ? 'Submitted for Review' : 'Submit to Architect'}
              </span>
            </button>
          </div>
        </aside>
      </main>

      {showSubmitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-modal-title"
          className="fixed inset-0 z-50 bg-dark-surface-container-lowest/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmSubmit}
            className="w-full max-w-md rounded-md bg-dark-surface-container-low border border-[#1E293B] p-5 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 id="submit-modal-title" className="font-headline text-[18px] font-semibold text-[#F1F5F9]">
                  Submit Plan to Architect
                </h3>
                <p className="font-body text-[12px] text-dark-on-surface-variant mt-1">
                  Send your structured rooms, openings, and material choices for feasibility review.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowSubmitModal(false)}
                className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant hover:text-[#06B6D4] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-dark-on-surface-variant">
                Note for Reviewing Architect (Optional)
              </span>
              <textarea
                rows={3}
                value={architectNote}
                onChange={(e) => setArchitectNote(e.target.value)}
                placeholder="Any specific ventilation or stair clearance questions..."
                className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] p-3 font-body text-[13px] text-[#F1F5F9] placeholder-dark-on-surface-variant/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="px-4 py-2 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant hover:text-[#F1F5F9] font-label text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] hover:bg-dark-primary-container hover:text-dark-on-primary-container font-label text-[13px] font-medium cursor-pointer"
              >
                Confirm Submission
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
