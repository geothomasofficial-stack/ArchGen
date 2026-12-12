import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  LayoutGrid,
  Palette,
  Send,
  Sparkles,
  ArrowUp,
  X,
} from 'lucide-react';
import { Blueprint2D } from '../components/Blueprint2D';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { Viewport3D } from '../components/Viewport3D';
import {
  DEFAULT_STUDIO_STATE,
  EXTERIOR_SWATCHES,
  FLOOR_TEXTURES,
  INTERIOR_SWATCHES,
  ROOF_SWATCHES,
  VIEWPORT_MODES,
} from '../data/cadDefaults';

const STORAGE_KEY = 'archgen3d_cedar_ridge_v1';

function loadInitialStudioState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STUDIO_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.rooms) || parsed.rooms.length === 0) {
      return DEFAULT_STUDIO_STATE;
    }
    return { ...DEFAULT_STUDIO_STATE, ...parsed };
  } catch {
    return DEFAULT_STUDIO_STATE;
  }
}

export default function StudioPage() {
  const [project, setProject] = useState(loadInitialStudioState);
  const [justSaved, setJustSaved] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [toast, setToast] = useState(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [architectNote, setArchitectNote] = useState('');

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

  const selectedRoom =
    project.rooms.find((r) => r.id === project.selectedRoomId) ?? project.rooms[0];

  const handleSaveProject = () => {
    const nextState = { ...project, lastSavedAt: new Date().toISOString() };
    setProject(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors
    }
    setJustSaved(true);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => setJustSaved(false), 1600);
  };

  const handleSelectRoom = useCallback((roomId) => {
    setProject((prev) => ({ ...prev, selectedRoomId: roomId }));
  }, []);

  const handleConfirmSubmit = (e) => {
    e.preventDefault();
    const nextState = {
      ...project,
      submittedForReview: true,
      lastSubmittedAt: new Date().toISOString(),
    };
    setProject(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors
    }
    setShowSubmitModal(false);
    setArchitectNote('');
    showToast(
      architectNote.trim()
        ? 'Plan and review note submitted to verified architect'
        : 'Plan submitted to verified architect for review',
    );
  };

  const handleAiAssistant = (e) => {
    e.preventDefault();
    const trimmed = aiInput.trim();
    if (!trimmed) return;
    // Gemini is optional and strictly non-geometric (explains designs / suggests preset colours).
    const lower = trimmed.toLowerCase();
    if (lower.includes('color') || lower.includes('colour') || lower.includes('palette')) {
      showToast('Suggested preset palette: Terracotta exterior + Warm Linen interior + Clay Tile roof.');
    } else {
      showToast(
        `Layout summary: ${selectedRoom?.name ?? 'Selected zone'} (${selectedRoom?.dimensionsLabel ?? ''}) connects cleanly to primary circulation.`,
      );
    }
    setAiInput('');
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] lg:overflow-hidden font-body antialiased">
      <CadNavbar
        projectName={project.projectName}
        roleLabel={project.role}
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
              {project.totalSqFt.toLocaleString()} Sq.Ft
            </span>
          </div>

          <div className="p-3 flex flex-col gap-2 overflow-y-auto flex-1 studio-scroll">
            {project.rooms.map((room) => {
              const isSelected = room.id === project.selectedRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => handleSelectRoom(room.id)}
                  className={`w-full text-left rounded-md bg-dark-surface-container border px-3 py-2 flex flex-col gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#06B6D4]'
                      : 'border-[#1E293B] hover:border-[#06B6D4]'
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
                    {room.dimensionsLabel} · {room.levelLabel}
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
                const active = project.viewportMode === modeItem.id;
                return (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() =>
                      setProject((prev) => ({ ...prev, viewportMode: modeItem.id }))
                    }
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

          {project.viewportMode === 'blueprint' ? (
            <Blueprint2D
              rooms={project.rooms}
              selectedRoomId={project.selectedRoomId}
              exteriorHex={project.exteriorColor.hex}
              interiorHex={project.interiorColor.hex}
              floorTexture={project.floorTexture}
              onSelectRoom={handleSelectRoom}
            />
          ) : (
            <Viewport3D
              mode={project.viewportMode}
              selectedRoomId={project.selectedRoomId}
              rooms={project.rooms}
              exteriorHex={project.exteriorColor.hex}
              interiorHex={project.interiorColor.hex}
              roofHex={project.roofColor.hex}
              floorTexture={project.floorTexture}
              onSelectRoom={handleSelectRoom}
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

          {/* Optional AI Assistant Bar (explanations & preset colour suggestions only) */}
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
                    {project.exteriorColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {EXTERIOR_SWATCHES.map((sw) => {
                    const active = project.exteriorColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Exterior ${sw.name}`}
                        onClick={() =>
                          setProject((prev) => ({ ...prev, exteriorColor: sw }))
                        }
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
                    {project.interiorColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {INTERIOR_SWATCHES.map((sw) => {
                    const active = project.interiorColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Interior ${sw.name}`}
                        onClick={() =>
                          setProject((prev) => ({ ...prev, interiorColor: sw }))
                        }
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
                    {project.roofColor.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {ROOF_SWATCHES.map((sw) => {
                    const active = project.roofColor.hex === sw.hex;
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        aria-label={`Roof ${sw.name}`}
                        onClick={() => setProject((prev) => ({ ...prev, roofColor: sw }))}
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
                    const active = project.floorTexture === tex.id;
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
                        onClick={() =>
                          setProject((prev) => ({ ...prev, floorTexture: tex.id }))
                        }
                        className={`rounded-md bg-dark-surface-container border p-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#06B6D4]'
                            : 'border-[#1E293B] hover:border-[#06B6D4]'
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
                    {selectedRoom.dimensionsLabel} · {selectedRoom.sqft} Sq.Ft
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
                {project.submittedForReview ? 'Submitted for Review' : 'Submit to Architect'}
              </span>
            </button>
          </div>
        </aside>
      </main>

      {/* Submit for Review Modal */}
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
