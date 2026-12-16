import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUp,
  CheckCircle2,
  Circle,
  LayoutGrid,
  Palette,
  Save,
  Send,
  Sparkles,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import apiClient, { getApiErrorMessage } from '../api/apiClient';
import { Blueprint2D } from '../components/Blueprint2D';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { Viewport3D } from '../components/Viewport3D';
import { useAuth } from '../context/authUtils';
import {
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
  if (!Array.isArray(rooms) || rooms.length === 0) return [];

  const pw = Number(layout.plotWidth) || 0;
  const pl = Number(layout.plotLength) || 0;

  return rooms.map((r) => {
    const floorTag = r.floor === 2 ? 'upper' : 'ground';
    const cx = r.x + r.w / 2 - pw / 2;
    const cz = r.y + r.d / 2 - pl / 2;
    const cy = floorTag === 'upper' ? 14 : 4.5;
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      sqft: r.sqft ?? Math.round(r.w * r.d),
      widthFt: r.w,
      lengthFt: r.d,
      dimensionsLabel: `${r.w}' × ${r.d}'`,
      levelLabel: r.floor === 2 ? 'G+1' : 'Ground',
      floor: floorTag,
      floorNum: r.floor === 2 ? 2 : 1,
      center3D: [cx, cy, cz],
      planRect: { x: r.x, y: r.y, w: r.w, h: r.d },
      doors: r.doors,
      windows: r.windows,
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
  const [blueprintMeta, setBlueprintMeta] = useState(null);
  const [layout, setLayout] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [viewportMode, setViewportMode] = useState('blueprint');

  const [exteriorColor, setExteriorColor] = useState(EXTERIOR_SWATCHES[0]);
  const [interiorColor, setInteriorColor] = useState(INTERIOR_SWATCHES[0]);
  const [roofColor, setRoofColor] = useState(ROOF_SWATCHES[0]);
  const [floorTexture, setFloorTexture] = useState('wood');

  const [justSaved, setJustSaved] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [applyingAiStyle, setApplyingAiStyle] = useState(false);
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
          const listRes = await apiClient.get('/projects', {
            headers: { Authorization: `Bearer ${token}` },
          });
          const first = listRes.data?.projects?.[0];
          if (!first) {
            if (!cancelled) {
              setProjectMeta(null);
              setBlueprintMeta(null);
              setLayout(null);
              setReviews([]);
              setLoading(false);
            }
            return;
          }
          targetId = String(first.id);
        }

        const res = await apiClient.get(`/projects/${targetId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = res.data ?? {};
        if (cancelled) return;

        const bpLayout = data?.blueprint?.layout_json ?? null;
        setProjectMeta(data.project);
        setBlueprintMeta(data.blueprint ?? null);
        setLayout(bpLayout);
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setSelectedRoomId(bpLayout?.rooms?.[0]?.id ?? '');
        setSubmittedForReview(
          data?.project?.status === 'submitted' || data?.project?.status === 'reviewed',
        );

        if (data?.styling) {
          setExteriorColor(findSwatch(EXTERIOR_SWATCHES, data.styling.ext_wall_color, EXTERIOR_SWATCHES[0]));
          setInteriorColor(findSwatch(INTERIOR_SWATCHES, data.styling.int_wall_color, INTERIOR_SWATCHES[0]));
          setRoofColor(findSwatch(ROOF_SWATCHES, data.styling.roof_color, ROOF_SWATCHES[0]));
          setFloorTexture(data.styling.floor_texture || 'wood');
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(getApiErrorMessage(err, 'Unable to load studio data.'));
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

  const updateSelectedRoom = useCallback(
    (patch) => {
      if (!selectedRoom) return;
      setLayout((prev) => {
        if (!prev || !Array.isArray(prev.rooms)) return prev;
        const maxPlotW = Number(prev.plotWidth) || 40;
        const maxPlotL = Number(prev.plotLength) || 60;
        const snapHalf = (v) => Math.round(v * 2) / 2;

        const nextRooms = prev.rooms.map((room) => {
          if (room.id !== selectedRoom.id) return room;
          const nextW =
            patch.w !== undefined ? Math.max(4, Math.min(maxPlotW - 4, snapHalf(Number(patch.w) || room.w))) : room.w;
          const nextD =
            patch.d !== undefined ? Math.max(4, Math.min(maxPlotL - 4, snapHalf(Number(patch.d) || room.d))) : room.d;
          const nextX =
            patch.x !== undefined
              ? Math.max(0, Math.min(maxPlotW - nextW, snapHalf(Number(patch.x) || 0)))
              : Math.min(room.x, Math.max(0, maxPlotW - nextW));
          const nextY =
            patch.y !== undefined
              ? Math.max(0, Math.min(maxPlotL - nextD, snapHalf(Number(patch.y) || 0)))
              : Math.min(room.y, Math.max(0, maxPlotL - nextD));
          const nextName = patch.name !== undefined ? patch.name : room.name;

          return {
            ...room,
            name: nextName,
            x: nextX,
            y: nextY,
            w: nextW,
            d: nextD,
            sqft: Math.round(nextW * nextD),
          };
        });

        const totalSqFt = Math.round(
          nextRooms.reduce((sum, r) => sum + (Number(r.sqft) || r.w * r.d || 0), 0),
        );

        return {
          ...prev,
          rooms: nextRooms,
          totalSqFt,
        };
      });
    },
    [selectedRoom],
  );

  const persistStyling = useCallback(
    async (stylePatch) => {
      if (!blueprintMeta?.id || !token) return;
      try {
        await apiClient.patch(`/blueprints/${blueprintMeta.id}/style`, stylePatch, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        showToast(getApiErrorMessage(err, 'Unable to save material selection.'), true);
      }
    },
    [blueprintMeta?.id, token, showToast],
  );

  const handleSaveBlueprintLayout = useCallback(async () => {
    if (!blueprintMeta?.id || !layout) return;
    setSavingLayout(true);
    try {
      const res = await apiClient.put(
        `/blueprints/${blueprintMeta.id}`,
        { layout_json: layout },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data?.blueprint) {
        setBlueprintMeta(res.data.blueprint);
      }
      setJustSaved(true);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = window.setTimeout(() => setJustSaved(false), 1600);
      showToast('Room layout saved to database.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to save blueprint layout.'), true);
    } finally {
      setSavingLayout(false);
    }
  }, [blueprintMeta?.id, layout, token, showToast]);

  const handleSaveProject = useCallback(async () => {
    if (!blueprintMeta?.id || !layout) return;
    setSavingLayout(true);
    try {
      const [bpRes] = await Promise.all([
        apiClient.put(
          `/blueprints/${blueprintMeta.id}`,
          { layout_json: layout },
          { headers: { Authorization: `Bearer ${token}` } },
        ),
        apiClient.patch(
          `/blueprints/${blueprintMeta.id}/style`,
          {
            ext_wall_color: exteriorColor.hex,
            int_wall_color: interiorColor.hex,
            roof_color: roofColor.hex,
            floor_texture: floorTexture,
          },
          { headers: { Authorization: `Bearer ${token}` } },
        ),
      ]);
      if (bpRes.data?.blueprint) {
        setBlueprintMeta(bpRes.data.blueprint);
      }
      setJustSaved(true);
      if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = window.setTimeout(() => setJustSaved(false), 1600);
      showToast('Blueprint and materials saved to database.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to save project changes.'), true);
    } finally {
      setSavingLayout(false);
    }
  }, [
    blueprintMeta?.id,
    layout,
    token,
    exteriorColor.hex,
    interiorColor.hex,
    roofColor.hex,
    floorTexture,
    showToast,
  ]);

  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    if (!projectMeta?.id) return;
    setSubmittingReview(true);
    try {
      const res = await apiClient.post(
        `/projects/${projectMeta.id}/submit`,
        { note: architectNote.trim() },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.data?.project) {
        setProjectMeta((prev) => ({ ...prev, ...res.data.project }));
      }
      setSubmittedForReview(true);
      setShowSubmitModal(false);
      setArchitectNote('');
      showToast('Plan submitted to verified architects for feasibility review.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to submit plan for review.'), true);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAiAssistant = async (e) => {
    e.preventDefault();
    const trimmed = aiInput.trim();
    if (!trimmed || !blueprintMeta?.id || aiLoading) return;

    setAiLoading(true);
    try {
      const res = await apiClient.post(
        `/blueprints/${blueprintMeta.id}/ai-suggest`,
        {
          prompt: trimmed,
          layout_json: layout,
          styling_configs: {
            ext_wall_color: exteriorColor.hex,
            int_wall_color: interiorColor.hex,
            roof_color: roofColor.hex,
            floor_texture: floorTexture,
          },
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (res.data?.suggestion) {
        setAiSuggestion({
          source: res.data.source || 'deterministic',
          ...res.data.suggestion,
        });
      }
      setAiInput('');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to get AI design suggestion.'), true);
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplySuggestedColors = async () => {
    if (!aiSuggestion || !blueprintMeta?.id) return;
    const nextExt = findSwatch(EXTERIOR_SWATCHES, aiSuggestion.ext_wall_color, exteriorColor);
    const nextInt = findSwatch(INTERIOR_SWATCHES, aiSuggestion.int_wall_color, interiorColor);
    const nextRoof = findSwatch(ROOF_SWATCHES, aiSuggestion.roof_color, roofColor);
    const nextTex = aiSuggestion.floor_texture || floorTexture;

    setExteriorColor(nextExt);
    setInteriorColor(nextInt);
    setRoofColor(nextRoof);
    setFloorTexture(nextTex);

    setApplyingAiStyle(true);
    try {
      await apiClient.patch(
        `/blueprints/${blueprintMeta.id}/style`,
        {
          ext_wall_color: nextExt.hex,
          int_wall_color: nextInt.hex,
          roof_color: nextRoof.hex,
          floor_texture: nextTex,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      showToast('Suggested colors applied and saved.');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Unable to save suggested colors.'), true);
    } finally {
      setApplyingAiStyle(false);
    }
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
                    onClick={() => {
                      if (modeItem.id === 'walk' && viewportMode !== 'walk') {
                        const living =
                          roomsList.find((r) => r.id === 'living' || /living/i.test(r.name || '')) ??
                          roomsList[0];
                        if (living) setSelectedRoomId(living.id);
                      }
                      setViewportMode(modeItem.id);
                    }}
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
              layout={layout}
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

          {/* AI Architectural Explanation & Palette Suggestion Card */}
          {aiSuggestion && (
            <div
              role="region"
              aria-label="AI architectural suggestion"
              className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-2rem)] max-w-xl rounded-md bg-dark-surface-container-low/95 border border-[#06B6D4] p-3.5 shadow-lg flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#06B6D4] shrink-0" aria-hidden="true" />
                  <span className="font-mono text-[11px] text-[#06B6D4]">
                    AI ARCHITECT ASSISTANT ·{' '}
                    {aiSuggestion.source === 'gemini' ? 'GEMINI 2.5' : 'PRESET ENGINE'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss AI suggestion"
                  onClick={() => setAiSuggestion(null)}
                  className="text-dark-on-surface-variant hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <p className="font-body text-[12px] leading-5 text-[#F1F5F9]">
                {aiSuggestion.explanation}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1E293B]">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-dark-on-surface-variant">
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="w-3 h-3 rounded-full border border-[#1E293B]"
                      style={{ backgroundColor: aiSuggestion.ext_wall_color }}
                    />
                    Ext
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="w-3 h-3 rounded-full border border-[#1E293B]"
                      style={{ backgroundColor: aiSuggestion.int_wall_color }}
                    />
                    Int
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="w-3 h-3 rounded-full border border-[#1E293B]"
                      style={{ backgroundColor: aiSuggestion.roof_color }}
                    />
                    Roof
                  </span>
                  <span className="uppercase text-[#06B6D4]">{aiSuggestion.floor_texture}</span>
                </div>

                <button
                  type="button"
                  disabled={applyingAiStyle}
                  onClick={handleApplySuggestedColors}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#06B6D4] text-[#001F26] font-label text-[12px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{applyingAiStyle ? 'Applying...' : 'Apply Suggested Colors'}</span>
                </button>
              </div>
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
                placeholder="Ask AI to explain layout or suggest a color palette..."
                aria-label="Optional AI design assistant"
                className="flex-1 bg-transparent border-0 p-1 font-body text-[13px] text-[#F1F5F9] placeholder-dark-on-surface-variant focus:ring-0 focus:outline-none"
              />
              <button
                type="submit"
                disabled={aiLoading}
                aria-label="Ask AI assistant"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#06B6D4] text-[#001F26] hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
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
                        onClick={() => {
                          setExteriorColor(sw);
                          persistStyling({ ext_wall_color: sw.hex });
                        }}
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
                        onClick={() => {
                          setInteriorColor(sw);
                          persistStyling({ int_wall_color: sw.hex });
                        }}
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
                        onClick={() => {
                          setRoofColor(sw);
                          persistStyling({ roof_color: sw.hex });
                        }}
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
                        onClick={() => {
                          setFloorTexture(tex.id);
                          persistStyling({ floor_texture: tex.id });
                        }}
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

              {/* Selected Room Inspector & 2D Editor */}
              {selectedRoom && (
                <div className="rounded-md bg-dark-surface-container-lowest border border-[#1E293B] p-3 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#06B6D4]">
                      ROOM EDITOR · FLOOR {selectedRoom.floor}
                    </span>
                    <span className="font-mono text-[11px] text-dark-on-surface-variant tabular-nums">
                      {selectedRoom.sqft} Sq.Ft
                    </span>
                  </div>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-dark-on-surface-variant">
                      Room Label
                    </span>
                    <input
                      type="text"
                      aria-label="Room label"
                      value={selectedRoom.name}
                      onChange={(e) => updateSelectedRoom({ name: e.target.value })}
                      className="rounded bg-dark-surface-container border border-[#1E293B] px-2.5 py-1.5 font-body text-[12px] text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] text-dark-on-surface-variant">
                        Width (ft)
                      </span>
                      <input
                        type="number"
                        aria-label="Room width"
                        min={4}
                        step={0.5}
                        value={selectedRoom.w}
                        onChange={(e) => updateSelectedRoom({ w: e.target.value })}
                        className="rounded bg-dark-surface-container border border-[#1E293B] px-2 py-1 font-mono text-[12px] text-[#F1F5F9] tabular-nums focus:border-[#06B6D4] focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] text-dark-on-surface-variant">
                        Depth (ft)
                      </span>
                      <input
                        type="number"
                        aria-label="Room depth"
                        min={4}
                        step={0.5}
                        value={selectedRoom.d}
                        onChange={(e) => updateSelectedRoom({ d: e.target.value })}
                        className="rounded bg-dark-surface-container border border-[#1E293B] px-2 py-1 font-mono text-[12px] text-[#F1F5F9] tabular-nums focus:border-[#06B6D4] focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] text-dark-on-surface-variant">
                        Offset X (ft)
                      </span>
                      <input
                        type="number"
                        aria-label="Room X offset"
                        min={0}
                        step={0.5}
                        value={selectedRoom.x}
                        onChange={(e) => updateSelectedRoom({ x: e.target.value })}
                        className="rounded bg-dark-surface-container border border-[#1E293B] px-2 py-1 font-mono text-[12px] text-[#F1F5F9] tabular-nums focus:border-[#06B6D4] focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] text-dark-on-surface-variant">
                        Offset Y (ft)
                      </span>
                      <input
                        type="number"
                        aria-label="Room Y offset"
                        min={0}
                        step={0.5}
                        value={selectedRoom.y}
                        onChange={(e) => updateSelectedRoom({ y: e.target.value })}
                        className="rounded bg-dark-surface-container border border-[#1E293B] px-2 py-1 font-mono text-[12px] text-[#F1F5F9] tabular-nums focus:border-[#06B6D4] focus:outline-none"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={savingLayout}
                    onClick={handleSaveBlueprintLayout}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-dark-primary-container border border-[#06B6D4] text-dark-on-primary-container font-label text-[12px] font-medium hover:bg-[#06B6D4] hover:text-[#001F26] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingLayout ? 'Saving Layout...' : 'Save Room Layout'}</span>
                  </button>
                </div>
              )}

              {/* Architect Feasibility Review Feedback */}
              {reviews.length > 0 && (
                <div className="rounded-md bg-dark-surface-container border border-[#06B6D4]/50 p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#06B6D4]">
                      ARCHITECT REVIEW
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#06B6D4]">
                      <Star className="w-3.5 h-3.5" fill="#06B6D4" aria-hidden="true" />
                      {reviews[0].rating} / 5
                    </span>
                  </div>
                  {reviews[0].architect_name && (
                    <span className="font-label text-[11px] text-dark-on-surface-variant">
                      By {reviews[0].architect_name}
                    </span>
                  )}
                  <p className="font-body text-[12px] text-[#F1F5F9]">
                    {reviews[0].comments || 'Reviewed by architect.'}
                  </p>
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
                disabled={submittingReview}
                className="px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] hover:bg-dark-primary-container hover:text-dark-on-primary-container font-label text-[13px] font-medium disabled:opacity-60 cursor-pointer"
              >
                {submittingReview ? 'Submitting...' : 'Confirm Submission'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
