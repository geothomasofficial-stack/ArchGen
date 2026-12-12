import { Box, Check, FolderOpen, Save, ShieldCheck, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/wizard', label: 'Wizard' },
  { to: '/studio', label: '2D/3D Studio' },
  { to: '/admin', label: 'Review & Admin' },
  { to: '/login', label: 'Account' },
];

export function CadNavbar({
  projectName,
  roleLabel = 'Homeowner',
  onSaveProject,
  justSaved = false,
  subtitleIcon = FolderOpen,
}) {
  const SubtitleIcon = subtitleIcon;
  const { pathname } = useLocation();

  return (
    <header className="min-h-14 shrink-0 bg-[#131C31] border-b border-[#1E293B] px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3 z-20">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <Link to="/wizard" className="flex items-center gap-2 shrink-0 group">
          <div className="w-8 h-8 rounded bg-[#004E5C] border border-[#06B6D4] flex items-center justify-center text-[#06B6D4]">
            <Box className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[18px] leading-[24px] font-semibold text-[#F1F5F9] tracking-tight whitespace-nowrap">
            ArchGen 3D
          </span>
        </Link>

        {projectName && (
          <>
            <span className="h-5 w-px bg-[#1E293B] shrink-0 hidden sm:inline-block" aria-hidden="true" />
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <SubtitleIcon className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
              <h1 className="font-title text-[14px] leading-[20px] font-semibold text-[#F1F5F9] truncate max-w-[260px]">
                {projectName}
              </h1>
            </div>
          </>
        )}
      </div>

      <nav aria-label="Primary pages" className="hidden md:flex items-center gap-1 rounded bg-[#0F172A] border border-[#1E293B] p-1">
        {NAV_LINKS.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors duration-100 whitespace-nowrap ${
                active
                  ? 'bg-[#004E5C] text-[#ACEDFF] border border-[#06B6D4]/60'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-2.5 shrink-0">
        <span
          role="status"
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#004E5C] border border-[#06B6D4] text-[#ACEDFF] font-label text-[11px] leading-[14px] font-medium whitespace-nowrap"
        >
          {roleLabel.toLowerCase().includes('architect') || roleLabel.toLowerCase().includes('admin') ? (
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <User className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{roleLabel}</span>
        </span>

        {onSaveProject && (
          <button
            id="save-project-btn"
            type="button"
            onClick={onSaveProject}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] leading-[20px] font-medium hover:bg-[#004E5C] hover:text-[#ACEDFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors duration-100 whitespace-nowrap cursor-pointer"
          >
            {justSaved ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{justSaved ? 'Saved' : 'Save Project'}</span>
          </button>
        )}
      </div>
    </header>
  );
}
