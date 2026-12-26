import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  Search,
  Sliders,
  Star,
  View,
  X,
} from 'lucide-react';
import apiClient, { getApiErrorMessage } from '../api/apiClient';
import { CadMassingViewport } from '../components/CadMassingViewport';
import { CadNavbar } from '../components/CadNavbar';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { useAuth } from '../context/authUtils';
import {
  EXTERIOR_SWATCHES,
  FLOOR_TEXTURES,
  INTERIOR_SWATCHES,
  ROOF_OPTIONS,
  ROOF_SWATCHES,
  SETBACK_CONSTANTS,
} from '../data/cadDefaults';

const VERDICT_OPTIONS = [
  { id: 'workable', label: 'Workable' },
  { id: 'needs_changes', label: 'Needs Changes' },
  { id: 'not_feasible', label: 'Not Feasible' },
];

function parseVerdictAndComment(rawComments) {
  const text = String(rawComments ?? '');
  const match = text.match(/^\[Verdict:\s*([a-z_]+)\]\s*(.*)$/is);
  if (!match) {
    return { verdict: 'workable', feedback: text };
  }
  return {
    verdict: match[1].toLowerCase(),
    feedback: match[2] ?? '',
  };
}

function mapApiProjectToDashboard(p) {
  const margins = p.layout_json?.buildable?.margins;
  const parsed = parseVerdictAndComment(p.review_comments);
  const rooms = Array.isArray(p.layout_json?.rooms)
    ? p.layout_json.rooms.map((r) => r.name)
    : [];
  const plotWidth = Number(p.plot_width) || 0;
  const plotDepth = Number(p.plot_length) || 0;

  return {
    id: p.id,
    name: p.title,
    homeowner: p.owner_name || p.owner_email || 'Homeowner',
    facing: `${p.facing || 'East'} Facing`,
    plotWidth,
    plotDepth,
    plotSize: plotWidth > 0 && plotDepth > 0 ? `${plotWidth} × ${plotDepth} ft` : '—',
    totalSqFt: Number(p.total_sqft) || Number(p.layout_json?.totalSqFt) || 0,
    floors: Number(p.floors) === 2 ? 'G+1' : 'Ground',
    roofStyle: p.roof_style || 'Flat Modern',
    status: p.status === 'reviewed' ? 'Reviewed' : 'Submitted',
    verdict: parsed.verdict,
    rating: Number(p.review_rating) || 4,
    feedback: parsed.feedback,
    reviewerName: p.reviewer_name || '',
    setbacks: {
      front: margins?.front ?? SETBACK_CONSTANTS.front,
      rear: margins?.rear ?? SETBACK_CONSTANTS.rear,
      left: margins?.sides ?? SETBACK_CONSTANTS.sides,
      right: margins?.sides ?? SETBACK_CONSTANTS.sides,
    },
    rooms,
    layoutJson: p.layout_json ?? null,
  };
}

function mapApiArchitect(a) {
  return {
    id: a.id,
    name: a.full_name,
    email: a.email,
    licenseNumber: `ARCH-${String(a.id).padStart(4, '0')}`,
    city: a.email,
    status: a.is_verified ? 'Verified' : 'Pending',
    isVerified: Boolean(a.is_verified),
    createdAt: a.created_at,
  };
}

export default function AdminDashboard() {
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isArchitect = user?.role === 'architect';

  const [section, setSection] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [architects, setArchitects] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');

  const [activeProjectId, setActiveProjectId] = useState(null);
  const [activeArchitectId, setActiveArchitectId] = useState(null);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('All');
  const [archFilter, setArchFilter] = useState('All');

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? null;
  const activeArchitect = architects.find((a) => a.id === activeArchitectId) ?? null;

  const [ratingDraft, setRatingDraft] = useState(4);
  const [verdictDraft, setVerdictDraft] = useState('workable');
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSavedNotice, setReviewSavedNotice] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;

    async function loadDashboard() {
      setLoadingData(true);
      setApiError('');
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const projReq = apiClient.get('/projects', { headers });
        const archReq = isAdmin ? apiClient.get('/admin/architects', { headers }) : Promise.resolve(null);

        const [projRes, archRes] = await Promise.all([projReq, archReq]);
        if (cancelled) return;

        const mappedProjects = Array.isArray(projRes?.data?.projects)
          ? projRes.data.projects.map(mapApiProjectToDashboard)
          : [];
        setProjects(mappedProjects);
        if (mappedProjects.length > 0) {
          const first = mappedProjects[0];
          setActiveProjectId(first.id);
          setRatingDraft(first.rating);
          setVerdictDraft(first.verdict || 'workable');
          setFeedbackDraft(first.feedback || '');
        }

        if (archRes?.data?.architects) {
          const mappedArchs = archRes.data.architects.map(mapApiArchitect);
          setArchitects(mappedArchs);
          if (mappedArchs.length > 0) {
            setActiveArchitectId(mappedArchs[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setApiError(getApiErrorMessage(err, 'Unable to load dashboard records.'));
        }
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [token, isAdmin]);

  const pendingProjectsCount = projects.filter((p) => p.status === 'Submitted').length;
  const reviewedProjectsCount = projects.filter((p) => p.status === 'Reviewed').length;
  const pendingArchitectsCount = architects.filter((a) => a.status === 'Pending').length;

  const selectProject = (project) => {
    setActiveProjectId(project.id);
    setRatingDraft(project.rating);
    setVerdictDraft(project.verdict || 'workable');
    setFeedbackDraft(project.feedback);
    setReviewSavedNotice(false);
    setApiError('');
  };

  const handleSubmitReview = async () => {
    if (!activeProject) return;
    if (!isArchitect) {
      setApiError('Only verified architect accounts can submit feasibility reviews.');
      return;
    }

    setSubmittingReview(true);
    setApiError('');
    try {
      const formattedComments = `[Verdict: ${verdictDraft}] ${feedbackDraft.trim()}`.trim();
      await apiClient.post(
        `/projects/${activeProject.id}/reviews`,
        { rating: ratingDraft, comments: formattedComments },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      const projRes = await apiClient.get('/projects', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (Array.isArray(projRes?.data?.projects)) {
        const mapped = projRes.data.projects.map(mapApiProjectToDashboard);
        setProjects(mapped);
        const refreshed = mapped.find((p) => p.id === activeProject.id);
        if (refreshed) {
          setRatingDraft(refreshed.rating);
          setVerdictDraft(refreshed.verdict || 'workable');
          setFeedbackDraft(refreshed.feedback || '');
        }
      }
      setReviewSavedNotice(true);
      window.setTimeout(() => setReviewSavedNotice(false), 1800);
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Unable to submit feasibility review.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleVerifyArchitect = async (archId) => {
    if (!isAdmin) return;
    setVerifyingId(archId);
    setApiError('');
    try {
      await apiClient.patch(
        `/admin/architects/${archId}/verify`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );

      const archRes = await apiClient.get('/admin/architects', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (Array.isArray(archRes?.data?.architects)) {
        setArchitects(archRes.data.architects.map(mapApiArchitect));
      }
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Unable to verify architect account.'));
    } finally {
      setVerifyingId(null);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = projectStatusFilter === 'All' || p.status === projectStatusFilter;
    const q = projectSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.homeowner.toLowerCase().includes(q) ||
      p.roofStyle.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredArchitects = architects.filter(
    (a) => archFilter === 'All' || a.status === archFilter,
  );

  return (
    <div className="min-h-screen flex flex-col bg-alabaster text-charcoal font-body antialiased">
      <CadNavbar
        projectName="Architect Review & Admin"
        roleLabel="Architect / Admin"
        subtitleIcon={Compass}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr_380px] min-h-0">
        {/* LEFT NAVIGATION RAIL: WARM STONE */}
        <aside className="bg-stone border-b lg:border-b-0 lg:border-r border-warm-border p-4 flex flex-col justify-between gap-6">
          <nav aria-label="Dashboard navigation" className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setSection('projects')}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                section === 'projects'
                  ? 'bg-terracotta border-terracotta text-white shadow-xs'
                  : 'bg-surface border-warm-border text-warm-slate hover:border-terracotta hover:text-charcoal'
              }`}
            >
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-[13px] font-medium">Submitted Projects</span>
              </div>
              <span className="font-mono text-[12px] tabular-nums">{projects.length}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setSection('architects')}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  section === 'architects'
                    ? 'bg-terracotta border-terracotta text-white shadow-xs'
                    : 'bg-surface border-warm-border text-warm-slate hover:border-terracotta hover:text-charcoal'
                }`}
              >
                <div className="flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="font-label text-[13px] font-medium">Verify Architects</span>
                </div>
                <span className="font-mono text-[12px] tabular-nums">{pendingArchitectsCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSection('presets')}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                section === 'presets'
                  ? 'bg-terracotta border-terracotta text-white shadow-xs'
                  : 'bg-surface border-warm-border text-warm-slate hover:border-terracotta hover:text-charcoal'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-[13px] font-medium">Design Presets</span>
              </div>
            </button>
          </nav>

          {/* Basic Platform Counts */}
          <div className="pt-4 border-t border-warm-border flex flex-col gap-2">
            <span className="font-label text-[11px] font-medium text-warm-slate">
              Platform Summary
            </span>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg bg-surface border border-warm-border p-2">
                <div className="font-mono text-[14px] font-semibold text-charcoal tabular-nums">
                  {projects.length}
                </div>
                <div className="font-label text-[10px] text-warm-slate">Created</div>
              </div>
              <div className="rounded-lg bg-surface border border-warm-border p-2">
                <div className="font-mono text-[14px] font-semibold text-terracotta tabular-nums">
                  {pendingProjectsCount}
                </div>
                <div className="font-label text-[10px] text-warm-slate">Queue</div>
              </div>
              <div className="rounded-lg bg-surface border border-warm-border p-2">
                <div className="font-mono text-[14px] font-semibold text-emerald-700 tabular-nums">
                  {reviewedProjectsCount}
                </div>
                <div className="font-label text-[10px] text-warm-slate">Reviewed</div>
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER MAIN AREA */}
        <section
          className={`p-5 sm:p-6 flex flex-col gap-5 min-w-0 bg-alabaster ${
            section === 'presets' ? 'lg:col-span-2' : ''
          }`}
        >
          {apiError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-body text-[12px] text-red-700"
            >
              {apiError}
            </div>
          )}

          {section === 'projects' && (
            <>
              <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-charcoal">
                    Submitted House Plans
                  </h2>
                  <p className="font-body text-[12px] text-warm-slate">
                    Inspect 3D massing, verify setbacks, and issue homeowner feasibility feedback.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-warm-slate absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      placeholder="Filter plans or owners..."
                      aria-label="Filter submitted house plans"
                      className="h-9 w-48 sm:w-56 rounded-md bg-surface border border-warm-border pl-8 pr-3 font-body text-[12px] text-charcoal placeholder-warm-slate/70 focus:border-terracotta focus:ring-1 focus:ring-terracotta focus:outline-none shadow-2xs"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter by review status"
                    className="inline-flex items-center p-0.5 rounded-lg bg-stone border border-warm-border"
                  >
                    {['All', 'Submitted', 'Reviewed'].map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setProjectStatusFilter(tab)}
                        className={`px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          projectStatusFilter === tab
                            ? 'bg-terracotta text-white shadow-xs'
                            : 'text-warm-slate hover:text-charcoal'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-surface border border-warm-border overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-warm-border bg-stone">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Project Name
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Homeowner
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Plot Size
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Total Sq.Ft
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Status
                      </th>
                      <th className="py-3 px-4 text-right font-label text-[12px] font-medium text-warm-slate">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-border">
                    {loadingData && (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center font-mono text-[12px] text-warm-slate">
                          Loading submitted projects from database...
                        </td>
                      </tr>
                    )}
                    {!loadingData && filteredProjects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center font-body text-[13px] text-warm-slate">
                          {projects.length === 0
                            ? 'No pending reviews'
                            : 'No pending reviews match the current filter.'}
                        </td>
                      </tr>
                    )}
                    {filteredProjects.map((project) => {
                      const isActive = project.id === activeProjectId;
                      const isReviewed = project.status === 'Reviewed';
                      return (
                        <tr
                          key={project.id}
                          onClick={() => selectProject(project)}
                          className={`cursor-pointer transition-colors ${
                            isActive ? 'bg-terracotta-soft' : 'bg-surface hover:bg-alabaster'
                          }`}
                        >
                          <td className="py-3 px-4 font-title text-[14px] font-semibold text-charcoal whitespace-nowrap">
                            {project.name}
                          </td>
                          <td className="py-3 px-3 font-body text-[14px] text-warm-slate whitespace-nowrap">
                            {project.homeowner}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-charcoal tabular-nums whitespace-nowrap">
                            {project.plotSize}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-charcoal tabular-nums whitespace-nowrap">
                            {project.totalSqFt.toLocaleString()} Sq.Ft
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-medium border ${
                                isReviewed
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {project.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                selectProject(project);
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-terracotta text-white'
                                  : 'bg-surface border border-warm-border text-charcoal hover:border-terracotta hover:text-terracotta'
                              }`}
                            >
                              <View className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Inspect 3D &amp; Review</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {section === 'architects' && isAdmin && (
            <>
              <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-charcoal">
                    Verify Architects
                  </h2>
                  <p className="font-body text-[12px] text-warm-slate">
                    Approve pending architect registrations before enabling review sign-in.
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 rounded-lg bg-stone border border-warm-border self-start">
                  {['All', 'Pending', 'Verified'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setArchFilter(tab)}
                      className={`px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        archFilter === tab
                          ? 'bg-terracotta text-white shadow-xs'
                          : 'text-warm-slate hover:text-charcoal'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-surface border border-warm-border overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-warm-border bg-stone">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Architect Name
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Account ID
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Email
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Status
                      </th>
                      <th className="py-3 px-4 text-right font-label text-[12px] font-medium text-warm-slate">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-border">
                    {loadingData && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center font-mono text-[12px] text-warm-slate">
                          Loading architect requests from database...
                        </td>
                      </tr>
                    )}
                    {!loadingData && filteredArchitects.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center font-body text-[13px] text-warm-slate">
                          No architect requests
                        </td>
                      </tr>
                    )}
                    {filteredArchitects.map((arch) => {
                      const active = arch.id === activeArchitectId;
                      return (
                        <tr
                          key={arch.id}
                          onClick={() => setActiveArchitectId(arch.id)}
                          className={`cursor-pointer transition-colors ${
                            active ? 'bg-terracotta-soft' : 'bg-surface hover:bg-alabaster'
                          }`}
                        >
                          <td className="py-3 px-4 font-title text-[14px] font-semibold text-charcoal whitespace-nowrap">
                            {arch.name}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-charcoal whitespace-nowrap">
                            {arch.licenseNumber}
                          </td>
                          <td className="py-3 px-3 font-body text-[13px] text-warm-slate whitespace-nowrap">
                            {arch.email}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-medium border ${
                                arch.status === 'Verified'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {arch.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {!arch.isVerified ? (
                              <button
                                type="button"
                                disabled={verifyingId === arch.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleVerifyArchitect(arch.id);
                                }}
                                className="px-2.5 py-1 rounded-md bg-terracotta text-white font-label text-[11px] font-medium hover:bg-terracotta-hover disabled:opacity-60 cursor-pointer"
                              >
                                {verifyingId === arch.id ? 'Verifying...' : 'Approve'}
                              </button>
                            ) : (
                              <span className="font-mono text-[11px] text-emerald-700 font-medium">Approved</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {section === 'presets' && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-charcoal">
                  Design &amp; Engine Standards
                </h2>
                <p className="font-body text-[12px] text-warm-slate">
                  Active material swatches, roof profiles, and rule-based setback constants enforced across Studio &amp; Solver.
                </p>
              </div>

              <div className="rounded-xl bg-surface border border-warm-border overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-warm-border bg-stone">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Category
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Name
                      </th>
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Value
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-warm-border bg-surface">
                    {EXTERIOR_SWATCHES.map((sw) => (
                      <tr key={`ext-${sw.hex}`} className="hover:bg-alabaster">
                        <td className="py-2.5 px-4 font-mono text-[12px] uppercase text-terracotta">Exterior Color</td>
                        <td className="py-2.5 px-3 font-title text-[13px] font-semibold text-charcoal">{sw.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-warm-slate">{sw.hex}</td>
                      </tr>
                    ))}
                    {INTERIOR_SWATCHES.map((sw) => (
                      <tr key={`int-${sw.hex}`} className="hover:bg-alabaster">
                        <td className="py-2.5 px-4 font-mono text-[12px] uppercase text-terracotta">Interior Color</td>
                        <td className="py-2.5 px-3 font-title text-[13px] font-semibold text-charcoal">{sw.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-warm-slate">{sw.hex}</td>
                      </tr>
                    ))}
                    {ROOF_SWATCHES.map((sw) => (
                      <tr key={`roof-c-${sw.hex}`} className="hover:bg-alabaster">
                        <td className="py-2.5 px-4 font-mono text-[12px] uppercase text-terracotta">Roof Color</td>
                        <td className="py-2.5 px-3 font-title text-[13px] font-semibold text-charcoal">{sw.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-warm-slate">{sw.hex}</td>
                      </tr>
                    ))}
                    {FLOOR_TEXTURES.map((tex) => (
                      <tr key={`tex-${tex.id}`} className="hover:bg-alabaster">
                        <td className="py-2.5 px-4 font-mono text-[12px] uppercase text-terracotta">Floor Tile</td>
                        <td className="py-2.5 px-3 font-title text-[13px] font-semibold text-charcoal">{tex.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-warm-slate">{tex.subtitle}</td>
                      </tr>
                    ))}
                    {ROOF_OPTIONS.map((roof) => (
                      <tr key={`roof-opt-${roof.id}`} className="hover:bg-alabaster">
                        <td className="py-2.5 px-4 font-mono text-[12px] uppercase text-terracotta">Roof Profile</td>
                        <td className="py-2.5 px-3 font-title text-[13px] font-semibold text-charcoal">{roof.id}</td>
                        <td className="py-2.5 px-4 font-mono text-[12px] text-warm-slate">{roof.subtitle}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-surface border border-warm-border overflow-x-auto shadow-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-warm-border bg-stone">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Layout Engine Setback Rule
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Front (ft)
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-warm-slate">
                        Rear (ft)
                      </th>
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-warm-slate">
                        Sides (ft)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="bg-surface">
                      <td className="py-3 px-4 font-title text-[13px] font-semibold text-charcoal">
                        Standard Rectangular Plot Envelope
                      </td>
                      <td className="py-3 px-3 font-mono text-[13px] text-charcoal tabular-nums">
                        {SETBACK_CONSTANTS.front} ft
                      </td>
                      <td className="py-3 px-3 font-mono text-[13px] text-charcoal tabular-nums">
                        {SETBACK_CONSTANTS.rear} ft
                      </td>
                      <td className="py-3 px-4 font-mono text-[13px] text-charcoal tabular-nums">
                        {SETBACK_CONSTANTS.sides} ft
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT SLIDE-OVER INSPECTION & REVIEW DRAWER */}
        {section === 'projects' && activeProject && (
          <aside
            aria-label="Project inspection and feasibility review drawer"
            className="bg-surface border-t lg:border-t-0 lg:border-l border-warm-border shadow-[-6px_0_24px_rgba(28,25,23,0.05)] flex flex-col justify-between min-h-0"
          >
            <div className="p-4 flex flex-col gap-4 overflow-y-auto studio-scroll">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-warm-border">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-[11px] font-medium text-terracotta">
                    3D Inspection &amp; Review
                  </span>
                  <h3 className="font-headline text-[18px] leading-6 font-semibold text-charcoal truncate">
                    {activeProject.name}
                  </h3>
                  <span className="font-body text-[12px] text-warm-slate truncate">
                    Homeowner: {activeProject.homeowner} · {activeProject.facing}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close review drawer"
                  onClick={() => setActiveProjectId(null)}
                  className="w-8 h-8 rounded-md bg-alabaster border border-warm-border text-warm-slate hover:text-terracotta hover:border-terracotta flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <CadMassingViewport project={activeProject} />

              <Link
                to={`/studio?projectId=${activeProject.id}`}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-alabaster border border-warm-border text-terracotta hover:border-terracotta hover:bg-terracotta-soft font-label text-[12px] font-medium transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inspect Full 2D/3D Studio</span>
              </Link>

              <DisclaimerBanner compact />

              <div className="flex flex-col gap-1.5 border-b border-warm-border pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[11px] text-warm-slate">Setback Margins</span>
                  <span className="font-mono text-[12px] text-charcoal tabular-nums">
                    F {activeProject.setbacks.front}&apos; · R {activeProject.setbacks.rear}&apos; · S {activeProject.setbacks.left}&apos;
                  </span>
                </div>
                <div className="font-body text-[12px] text-warm-slate">
                  {activeProject.rooms.join(' · ')}
                </div>
              </div>

              {/* Architect Verdict */}
              <div className="flex flex-col gap-1.5">
                <span className="font-title text-[14px] font-semibold text-charcoal">
                  Architect Verdict
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {VERDICT_OPTIONS.map((v) => {
                    const active = verdictDraft === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVerdictDraft(v.id)}
                        className={`px-2 py-1.5 rounded-md border font-label text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-terracotta border-terracotta text-white'
                            : 'bg-alabaster border-warm-border text-warm-slate hover:border-terracotta hover:text-charcoal'
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 1-5 Feasibility Star Rating */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[14px] font-semibold text-charcoal">
                    Feasibility Rating
                  </span>
                  <span className="font-mono text-[12px] text-terracotta font-medium tabular-nums">
                    {ratingDraft} / 5
                  </span>
                </div>
                <div role="radiogroup" aria-label="Feasibility star rating" className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const filled = starValue <= ratingDraft;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={ratingDraft === starValue}
                        aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                        onClick={() => setRatingDraft(starValue)}
                        className={`p-1 rounded hover:bg-stone transition-colors cursor-pointer ${
                          filled ? 'text-terracotta' : 'text-[#A8A29E]'
                        }`}
                      >
                        <Star
                          className="w-5 h-5"
                          fill={filled ? '#C2410C' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-charcoal">
                  Architect Feedback
                </span>
                <textarea
                  rows={4}
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="Note setback clearance, staircase alignment, or ventilation suggestions..."
                  className="w-full rounded-md bg-alabaster border border-warm-border p-3 font-body text-[13px] text-charcoal placeholder-warm-slate/60 focus:bg-surface focus:border-terracotta focus:ring-1 focus:ring-terracotta focus:outline-none"
                />
              </label>
            </div>

            <div className="p-4 border-t border-warm-border bg-stone shrink-0">
              <button
                type="button"
                disabled={submittingReview || !isArchitect}
                onClick={handleSubmitReview}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md font-label text-[14px] font-medium transition-colors disabled:opacity-60 shadow-xs cursor-pointer ${
                  reviewSavedNotice
                    ? 'bg-emerald-600 text-white'
                    : 'bg-terracotta text-white hover:bg-terracotta-hover'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  {!isArchitect
                    ? 'Architect Role Required to Review'
                    : submittingReview
                      ? 'Submitting Review...'
                      : reviewSavedNotice
                        ? 'Review Submitted'
                        : 'Submit Feasibility Review'}
                </span>
              </button>
            </div>
          </aside>
        )}

        {section === 'architects' && isAdmin && activeArchitect && (
          <aside
            aria-label="Architect verification drawer"
            className="bg-surface border-t lg:border-t-0 lg:border-l border-warm-border shadow-[-6px_0_24px_rgba(28,25,23,0.05)] flex flex-col justify-between min-h-0"
          >
            <div className="p-4 flex flex-col gap-4 overflow-y-auto studio-scroll">
              <div className="pb-3 border-b border-warm-border">
                <span className="font-label text-[11px] font-medium text-terracotta">
                  Credential Audit
                </span>
                <h3 className="font-headline text-[18px] font-semibold text-charcoal">
                  {activeArchitect.name}
                </h3>
                <span className="font-mono text-[12px] text-warm-slate">
                  {activeArchitect.licenseNumber} · {activeArchitect.email}
                </span>
              </div>

              <div className="flex flex-col gap-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-warm-slate">Verification Status</span>
                  <span className="font-mono text-charcoal font-medium">
                    {activeArchitect.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-warm-slate">Registered</span>
                  <span className="font-mono text-charcoal">
                    {activeArchitect.createdAt
                      ? new Date(activeArchitect.createdAt).toLocaleDateString()
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-warm-border bg-stone flex items-center gap-2">
              <button
                type="button"
                disabled={activeArchitect.isVerified || verifyingId === activeArchitect.id}
                onClick={() => handleVerifyArchitect(activeArchitect.id)}
                className="flex-1 px-3 py-2 rounded-md bg-terracotta text-white font-label text-[13px] font-medium hover:bg-terracotta-hover disabled:opacity-60 shadow-xs cursor-pointer"
              >
                {activeArchitect.isVerified
                  ? 'Architect Verified'
                  : verifyingId === activeArchitect.id
                    ? 'Verifying...'
                    : 'Approve Architect'}
              </button>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}
