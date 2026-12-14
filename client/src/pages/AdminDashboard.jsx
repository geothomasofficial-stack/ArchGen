import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Compass,
  ExternalLink,
  Plus,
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
import { INITIAL_DESIGN_PRESETS } from '../data/cadDefaults';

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

  return {
    id: p.id,
    name: p.title,
    homeowner: p.owner_name || p.owner_email || 'Homeowner',
    facing: `${p.facing || 'East'} Facing`,
    plotWidth: Number(p.plot_width) || 40,
    plotDepth: Number(p.plot_length) || 60,
    plotSize: `${Number(p.plot_width) || 40} × ${Number(p.plot_length) || 60} ft`,
    totalSqFt: Number(p.total_sqft) || Number(p.layout_json?.totalSqFt) || 0,
    floors: Number(p.floors) === 2 ? 'G+1' : 'Ground',
    roofStyle: p.roof_style || 'Flat Modern',
    status: p.status === 'reviewed' ? 'Reviewed' : 'Submitted',
    verdict: parsed.verdict,
    rating: Number(p.review_rating) || 4,
    feedback: parsed.feedback,
    reviewerName: p.reviewer_name || '',
    setbacks: {
      front: margins?.front ?? 3,
      rear: margins?.rear ?? 2,
      left: margins?.sides ?? 2,
      right: margins?.sides ?? 2,
    },
    rooms,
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
  const [presets, setPresets] = useState(INITIAL_DESIGN_PRESETS);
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

  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetKind, setNewPresetKind] = useState('color');
  const [newPresetValue, setNewPresetValue] = useState('#06B6D4');
  const [presetSavedNotice, setPresetSavedNotice] = useState(false);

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

      setProjects((prev) =>
        prev.map((p) =>
          p.id === activeProject.id
            ? {
                ...p,
                rating: ratingDraft,
                verdict: verdictDraft,
                feedback: feedbackDraft.trim(),
                status: 'Reviewed',
              }
            : p,
        ),
      );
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
      const res = await apiClient.patch(
        `/admin/architects/${archId}/verify`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const updated = res.data?.architect;
      setArchitects((prev) =>
        prev.map((a) =>
          a.id === archId
            ? {
                ...a,
                status: updated?.is_verified === false ? 'Pending' : 'Verified',
                isVerified: true,
              }
            : a,
        ),
      );
    } catch (err) {
      setApiError(getApiErrorMessage(err, 'Unable to verify architect account.'));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleTogglePreset = (presetId) => {
    setPresets((prev) => ({
      ...prev,
      materialPresets: prev.materialPresets.map((item) =>
        item.id === presetId ? { ...item, active: !item.active } : item,
      ),
    }));
  };

  const handleAddPreset = (e) => {
    e.preventDefault();
    if (!newPresetName.trim()) return;
    const item = {
      id: `preset-${Date.now()}`,
      kind: newPresetKind,
      name: newPresetName.trim(),
      value: newPresetValue.trim() || '#06B6D4',
      description: 'Custom admin-approved finish preset',
      active: true,
    };
    setPresets((prev) => ({
      ...prev,
      materialPresets: [item, ...prev.materialPresets],
    }));
    setNewPresetName('');
    setPresetSavedNotice(true);
    window.setTimeout(() => setPresetSavedNotice(false), 1600);
  };

  const handleMarginChange = (ruleId, field, value) => {
    setPresets((prev) => ({
      ...prev,
      marginRules: prev.marginRules.map((r) =>
        r.id === ruleId ? { ...r, [field]: Math.max(0, Number(value) || 0) } : r,
      ),
    }));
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
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
      <CadNavbar
        projectName="Architect Review & Admin"
        roleLabel="Architect / Admin"
        subtitleIcon={Compass}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[240px_1fr_380px] min-h-0">
        {/* LEFT NAVIGATION RAIL */}
        <aside className="bg-dark-surface-container-low border-b lg:border-b-0 lg:border-r border-[#1E293B] p-4 flex flex-col justify-between gap-6">
          <nav aria-label="Dashboard navigation" className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setSection('projects')}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                section === 'projects'
                  ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                  : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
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
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                  section === 'architects'
                    ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                    : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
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
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded border text-left transition-colors cursor-pointer ${
                section === 'presets'
                  ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                  : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-[13px] font-medium">Design Presets</span>
              </div>
            </button>
          </nav>

          {/* Basic Platform Counts */}
          <div className="pt-4 border-t border-[#1E293B] flex flex-col gap-2">
            <span className="font-label text-[11px] font-medium text-dark-on-surface-variant">
              Platform Summary
            </span>
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded bg-dark-surface-container border border-[#1E293B] p-1.5">
                <div className="font-mono text-[14px] font-semibold text-[#F1F5F9] tabular-nums">
                  {projects.length}
                </div>
                <div className="font-label text-[10px] text-dark-on-surface-variant">Created</div>
              </div>
              <div className="rounded bg-dark-surface-container border border-[#1E293B] p-1.5">
                <div className="font-mono text-[14px] font-semibold text-[#06B6D4] tabular-nums">
                  {pendingProjectsCount}
                </div>
                <div className="font-label text-[10px] text-dark-on-surface-variant">Queue</div>
              </div>
              <div className="rounded bg-dark-surface-container border border-[#1E293B] p-1.5">
                <div className="font-mono text-[14px] font-semibold text-success tabular-nums">
                  {reviewedProjectsCount}
                </div>
                <div className="font-label text-[10px] text-dark-on-surface-variant">Reviewed</div>
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER MAIN AREA */}
        <section
          className={`p-5 sm:p-6 flex flex-col gap-5 min-w-0 bg-[#0F172A] ${
            section === 'presets' ? 'lg:col-span-2' : ''
          }`}
        >
          {apiError && (
            <div
              role="alert"
              className="rounded border border-error/60 bg-error/15 px-3 py-2 font-body text-[12px] text-red-200"
            >
              {apiError}
            </div>
          )}

          {section === 'projects' && (
            <>
              <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-[#F1F5F9]">
                    Submitted House Plans
                  </h2>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Inspect 3D massing, verify setbacks, and issue homeowner feasibility feedback.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative">
                    <Search className="w-4 h-4 text-dark-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      placeholder="Filter plans or owners..."
                      aria-label="Filter submitted house plans"
                      className="h-9 w-48 sm:w-56 rounded bg-dark-surface-container-low border border-[#1E293B] pl-8 pr-3 font-body text-[12px] text-[#F1F5F9] placeholder-dark-on-surface-variant focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter by review status"
                    className="inline-flex items-center p-0.5 rounded bg-dark-surface-container-low border border-[#1E293B]"
                  >
                    {['All', 'Submitted', 'Reviewed'].map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setProjectStatusFilter(tab)}
                        className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          projectStatusFilter === tab
                            ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]/60'
                            : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-md bg-dark-surface-container-low border border-[#1E293B] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E293B] bg-dark-surface-container">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Project Name
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Homeowner
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Plot Size
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Total Sq.Ft
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Status
                      </th>
                      <th className="py-3 px-4 text-right font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {loadingData && (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center font-mono text-[12px] text-dark-on-surface-variant">
                          Loading submitted projects from database...
                        </td>
                      </tr>
                    )}
                    {!loadingData && filteredProjects.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 px-4 text-center font-body text-[13px] text-dark-on-surface-variant">
                          No submitted or reviewed projects match the current filter.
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
                            isActive ? 'bg-[#1E293B]' : 'hover:bg-dark-surface-container'
                          }`}
                        >
                          <td className="py-3 px-4 font-title text-[14px] font-semibold text-[#F1F5F9] whitespace-nowrap">
                            {project.name}
                          </td>
                          <td className="py-3 px-3 font-body text-[14px] text-dark-on-surface-variant whitespace-nowrap">
                            {project.homeowner}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-[#F1F5F9] tabular-nums whitespace-nowrap">
                            {project.plotSize}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-[#F1F5F9] tabular-nums whitespace-nowrap">
                            {project.totalSqFt.toLocaleString()} Sq.Ft
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-medium ${
                                isReviewed
                                  ? 'bg-success text-on-success'
                                  : 'bg-dark-primary-container border border-[#06B6D4] text-dark-on-primary-container'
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
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded font-label text-[12px] font-medium transition-colors cursor-pointer ${
                                isActive
                                  ? 'bg-[#06B6D4] text-[#001F26]'
                                  : 'bg-dark-surface-container border border-[#1E293B] text-[#F1F5F9] hover:border-[#06B6D4]'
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
                  <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-[#F1F5F9]">
                    Verify Architects
                  </h2>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Approve pending architect registrations before enabling review sign-in.
                  </p>
                </div>

                <div className="inline-flex items-center p-0.5 rounded bg-dark-surface-container-low border border-[#1E293B] self-start">
                  {['All', 'Pending', 'Verified'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setArchFilter(tab)}
                      className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        archFilter === tab
                          ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]/60'
                          : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-md bg-dark-surface-container-low border border-[#1E293B] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E293B] bg-dark-surface-container">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Architect Name
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Account ID
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Email
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Status
                      </th>
                      <th className="py-3 px-4 text-right font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {filteredArchitects.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 px-4 text-center font-body text-[13px] text-dark-on-surface-variant">
                          No architect accounts found.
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
                            active ? 'bg-[#1E293B]' : 'hover:bg-dark-surface-container'
                          }`}
                        >
                          <td className="py-3 px-4 font-title text-[14px] font-semibold text-[#F1F5F9] whitespace-nowrap">
                            {arch.name}
                          </td>
                          <td className="py-3 px-3 font-mono text-[12px] text-[#F1F5F9] whitespace-nowrap">
                            {arch.licenseNumber}
                          </td>
                          <td className="py-3 px-3 font-body text-[13px] text-dark-on-surface-variant whitespace-nowrap">
                            {arch.email}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-medium ${
                                arch.status === 'Verified'
                                  ? 'bg-success text-on-success'
                                  : 'bg-warning text-on-warning'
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
                                className="px-2.5 py-1 rounded bg-[#06B6D4] text-[#001F26] font-label text-[11px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-60 cursor-pointer"
                              >
                                {verifyingId === arch.id ? 'Verifying...' : 'Approve'}
                              </button>
                            ) : (
                              <span className="font-mono text-[11px] text-success">Approved</span>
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
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-headline text-[24px] leading-7.5 font-semibold text-[#F1F5F9]">
                    Design &amp; Material Presets
                  </h2>
                  <p className="font-body text-[12px] text-dark-on-surface-variant">
                    Manage approved colours, floor tiles, roof styles, and plot setback constants.
                  </p>
                </div>
                {presetSavedNotice && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success text-on-success font-label text-[12px] font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Preset Added
                  </span>
                )}
              </div>

              {/* Add Preset Form */}
              <form
                onSubmit={handleAddPreset}
                className="rounded-md bg-dark-surface-container-low border border-[#1E293B] p-4 grid grid-cols-1 sm:grid-cols-[140px_1fr_160px_auto] gap-3 items-end"
              >
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-dark-on-surface-variant">Kind</span>
                  <select
                    value={newPresetKind}
                    onChange={(e) => setNewPresetKind(e.target.value)}
                    className="rounded bg-dark-surface-container-lowest border border-[#1E293B] px-2.5 py-2 font-body text-[13px] text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
                  >
                    <option value="color">Color</option>
                    <option value="tile">Floor Tile</option>
                    <option value="roof">Roof Style</option>
                    <option value="template">Template</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-dark-on-surface-variant">Preset Name</span>
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    placeholder="e.g. Laterite Red Plaster"
                    className="rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-body text-[13px] text-[#F1F5F9] placeholder-dark-on-surface-variant/60 focus:border-[#06B6D4] focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-dark-on-surface-variant">Value / Hex</span>
                  <input
                    type="text"
                    value={newPresetValue}
                    onChange={(e) => setNewPresetValue(e.target.value)}
                    className="rounded bg-dark-surface-container-lowest border border-[#1E293B] px-3 py-2 font-mono text-[13px] text-[#F1F5F9] focus:border-[#06B6D4] focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Preset</span>
                </button>
              </form>

              {/* Material Presets Table */}
              <div className="rounded-md bg-dark-surface-container-low border border-[#1E293B] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E293B] bg-dark-surface-container">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Kind
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Name
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Value
                      </th>
                      <th className="py-3 px-4 text-right font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {presets.materialPresets.map((preset) => (
                      <tr key={preset.id}>
                        <td className="py-3 px-4 font-mono text-[12px] uppercase text-[#06B6D4]">
                          {preset.kind}
                        </td>
                        <td className="py-3 px-3 font-title text-[14px] font-semibold text-[#F1F5F9]">
                          {preset.name}
                        </td>
                        <td className="py-3 px-3 font-mono text-[12px] text-dark-on-surface-variant">
                          {preset.value}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleTogglePreset(preset.id)}
                            className={`px-2.5 py-1 rounded-full font-label text-[11px] font-medium cursor-pointer ${
                              preset.active
                                ? 'bg-success text-on-success'
                                : 'bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant'
                            }`}
                          >
                            {preset.active ? 'Active' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Configurable Setback Margin Constants */}
              <div className="rounded-md bg-dark-surface-container-low border border-[#1E293B] overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E293B] bg-dark-surface-container">
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Plot Category
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Front (ft)
                      </th>
                      <th className="py-3 px-3 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Rear (ft)
                      </th>
                      <th className="py-3 px-4 font-label text-[12px] font-medium text-dark-on-surface-variant">
                        Side (ft)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]">
                    {presets.marginRules.map((rule) => (
                      <tr key={rule.id}>
                        <td className="py-3 px-4 font-title text-[13px] font-semibold text-[#F1F5F9]">
                          {rule.plotCategory}
                        </td>
                        {['frontFt', 'rearFt', 'sideFt'].map((field) => (
                          <td key={field} className="py-3 px-3">
                            <input
                              type="number"
                              min={0}
                              max={30}
                              value={rule[field]}
                              onChange={(e) => handleMarginChange(rule.id, field, e.target.value)}
                              className="w-20 rounded bg-dark-surface-container-lowest border border-[#1E293B] px-2.5 py-1 font-mono text-[13px] text-[#F1F5F9] tabular-nums focus:border-[#06B6D4] focus:outline-none"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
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
            className="bg-dark-surface-container-low border-t lg:border-t-0 lg:border-l border-[#1E293B] flex flex-col justify-between min-h-0"
          >
            <div className="p-4 flex flex-col gap-4 overflow-y-auto studio-scroll">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#1E293B]">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-[11px] font-medium text-[#06B6D4]">
                    3D Inspection &amp; Review
                  </span>
                  <h3 className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9] truncate">
                    {activeProject.name}
                  </h3>
                  <span className="font-body text-[12px] text-dark-on-surface-variant truncate">
                    Homeowner: {activeProject.homeowner} · {activeProject.facing}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close review drawer"
                  onClick={() => setActiveProjectId(null)}
                  className="w-8 h-8 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant hover:text-[#06B6D4] hover:border-[#06B6D4] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <CadMassingViewport project={activeProject} />

              <Link
                to={`/studio?projectId=${activeProject.id}`}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded bg-dark-surface-container border border-[#1E293B] text-[#06B6D4] hover:border-[#06B6D4] font-label text-[12px] font-medium transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inspect Full 2D/3D Studio</span>
              </Link>

              <DisclaimerBanner compact />

              <div className="flex flex-col gap-1.5 border-b border-[#1E293B] pb-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-[11px] text-dark-on-surface-variant">Setback Margins</span>
                  <span className="font-mono text-[12px] text-[#F1F5F9] tabular-nums">
                    F {activeProject.setbacks.front}&apos; · R {activeProject.setbacks.rear}&apos; · S {activeProject.setbacks.left}&apos;
                  </span>
                </div>
                <div className="font-body text-[12px] text-dark-on-surface-variant">
                  {activeProject.rooms.join(' · ')}
                </div>
              </div>

              {/* Architect Verdict */}
              <div className="flex flex-col gap-1.5">
                <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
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
                        className={`px-2 py-1.5 rounded border font-label text-[11px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-dark-primary-container border-[#06B6D4] text-dark-on-primary-container'
                            : 'bg-dark-surface-container border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4]'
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
                  <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                    Feasibility Rating
                  </span>
                  <span className="font-mono text-[12px] text-[#06B6D4] tabular-nums">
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
                        className={`p-1 rounded hover:bg-dark-surface-container transition-colors cursor-pointer ${
                          filled ? 'text-[#06B6D4]' : 'text-dark-on-surface-variant'
                        }`}
                      >
                        <Star
                          className="w-5 h-5"
                          fill={filled ? '#06B6D4' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold text-[#F1F5F9]">
                  Architect Feedback
                </span>
                <textarea
                  rows={4}
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="Note setback clearance, staircase alignment, or ventilation suggestions..."
                  className="w-full rounded bg-dark-surface-container-lowest border border-[#1E293B] p-3 font-body text-[13px] text-[#F1F5F9] placeholder-dark-on-surface-variant/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                />
              </label>
            </div>

            <div className="p-4 border-t border-[#1E293B] bg-dark-surface-container-low shrink-0">
              <button
                type="button"
                disabled={submittingReview || !isArchitect}
                onClick={handleSubmitReview}
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded font-label text-[14px] font-medium transition-colors disabled:opacity-60 cursor-pointer ${
                  reviewSavedNotice
                    ? 'bg-success text-on-success'
                    : 'bg-[#06B6D4] text-[#001F26] hover:bg-dark-primary-container hover:text-dark-on-primary-container'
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
            className="bg-dark-surface-container-low border-t lg:border-t-0 lg:border-l border-[#1E293B] flex flex-col justify-between min-h-0"
          >
            <div className="p-4 flex flex-col gap-4 overflow-y-auto studio-scroll">
              <div className="pb-3 border-b border-[#1E293B]">
                <span className="font-label text-[11px] font-medium text-[#06B6D4]">
                  Credential Audit
                </span>
                <h3 className="font-headline text-[18px] font-semibold text-[#F1F5F9]">
                  {activeArchitect.name}
                </h3>
                <span className="font-mono text-[12px] text-dark-on-surface-variant">
                  {activeArchitect.licenseNumber} · {activeArchitect.email}
                </span>
              </div>

              <div className="flex flex-col gap-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-dark-on-surface-variant">Verification Status</span>
                  <span className="font-mono text-[#F1F5F9]">
                    {activeArchitect.status}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-dark-on-surface-variant">Registered</span>
                  <span className="font-mono text-[#F1F5F9]">
                    {activeArchitect.createdAt
                      ? new Date(activeArchitect.createdAt).toLocaleDateString()
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#1E293B] flex items-center gap-2">
              <button
                type="button"
                disabled={activeArchitect.isVerified || verifyingId === activeArchitect.id}
                onClick={() => handleVerifyArchitect(activeArchitect.id)}
                className="flex-1 px-3 py-2 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container disabled:opacity-60 cursor-pointer"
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
