import { Box, Check, FolderOpen, LogOut, Save, ShieldCheck, User } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/authUtils';

export function CadNavbar({
  projectName,
  roleLabel,
  onSaveProject,
  justSaved = false,
  subtitleIcon = FolderOpen,
}) {
  const SubtitleIcon = subtitleIcon;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const resolvedRole = user?.role || roleLabel || 'Homeowner';
  const displayRole =
    resolvedRole === 'user'
      ? 'Homeowner'
      : resolvedRole.charAt(0).toUpperCase() + resolvedRole.slice(1);

  const navLinks =
    user?.role === 'architect' || user?.role === 'admin'
      ? [
          { to: '/admin', label: 'Review & Admin' },
          { to: '/studio', label: '2D/3D Studio' },
        ]
      : [
          { to: '/wizard', label: 'Wizard' },
          { to: '/studio', label: '2D/3D Studio' },
        ];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="min-h-14 shrink-0 bg-dark-surface-container-low border-b border-[#1E293B] px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3 z-20">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <Link to={user?.role === 'user' ? '/wizard' : '/admin'} className="flex items-center gap-2 shrink-0 group">
          <div className="w-8 h-8 rounded bg-dark-primary-container border border-[#06B6D4] flex items-center justify-center text-[#06B6D4]">
            <Box className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[18px] leading-6 font-semibold text-[#F1F5F9] tracking-tight whitespace-nowrap">
            ArchGen 3D
          </span>
        </Link>

        {projectName && (
          <>
            <span className="h-5 w-px bg-[#1E293B] shrink-0 hidden sm:inline-block" aria-hidden="true" />
            <div className="hidden sm:flex items-center gap-2 min-w-0">
              <SubtitleIcon className="w-4 h-4 text-dark-on-surface-variant shrink-0" aria-hidden="true" />
              <h1 className="font-title text-[14px] leading-5 font-semibold text-[#F1F5F9] truncate max-w-65">
                {projectName}
              </h1>
            </div>
          </>
        )}
      </div>

      <nav aria-label="Primary pages" className="hidden md:flex items-center gap-1 rounded bg-[#0F172A] border border-[#1E293B] p-1">
        {navLinks.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors duration-100 whitespace-nowrap ${
                active
                  ? 'bg-dark-primary-container text-dark-on-primary-container border border-[#06B6D4]/60'
                  : 'text-dark-on-surface-variant hover:text-[#F1F5F9]'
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
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-dark-primary-container border border-[#06B6D4] text-dark-on-primary-container font-label text-[11px] leading-3.5 font-medium whitespace-nowrap"
        >
          {displayRole === 'Architect' || displayRole === 'Admin' ? (
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <User className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{user?.full_name ? `${user.full_name} · ${displayRole}` : displayRole}</span>
        </span>

        {onSaveProject && (
          <button
            id="save-project-btn"
            type="button"
            onClick={onSaveProject}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[13px] leading-5 font-medium hover:bg-dark-primary-container hover:text-dark-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors duration-100 whitespace-nowrap cursor-pointer"
          >
            {justSaved ? (
              <Check className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{justSaved ? 'Saved' : 'Save Project'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-dark-surface-container border border-[#1E293B] text-dark-on-surface-variant hover:border-[#06B6D4] hover:text-[#F1F5F9] font-label text-[12px] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
