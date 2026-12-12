import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  Compass,
  HardHat,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { DisclaimerBanner } from '../components/DisclaimerBanner';

const ROLE_OPTIONS = [
  {
    id: 'homeowner',
    label: 'Homeowner',
    subtitle: 'Create plans, edit 2D/3D views, submit for review',
    icon: User,
  },
  {
    id: 'architect',
    label: 'Architect',
    subtitle: 'Inspect submitted 2D/3D plans & post feasibility verdicts',
    icon: Compass,
  },
  {
    id: 'admin',
    label: 'Admin',
    subtitle: 'Approve architects, manage presets & user accounts',
    icon: ShieldCheck,
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('homeowner');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [licenseId, setLicenseId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!email.trim() || !password.trim()) {
      setError('Please enter both your email address and password.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      setError('Please enter your full name to register.');
      return;
    }

    if (mode === 'register' && role === 'admin') {
      setError('Admin accounts are provisioned by the system seed and cannot self-register.');
      return;
    }

    if (mode === 'register' && role === 'architect') {
      setNotice(
        'Architect account registered in pending status. An Admin must approve your license before review access is enabled.',
      );
      return;
    }

    try {
      localStorage.setItem(
        'archgen3d_session_preview',
        JSON.stringify({
          role,
          email: email.trim(),
          name: name.trim() || email.split('@')[0],
        }),
      );
    } catch {
      // Ignore storage errors
    }

    if (role === 'homeowner') {
      navigate('/wizard');
    } else {
      navigate('/admin');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0F172A] text-[#F1F5F9] font-body antialiased">
      <header className="h-14 shrink-0 bg-[#131C31] border-b border-[#1E293B] px-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#004E5C] border border-[#06B6D4] flex items-center justify-center text-[#06B6D4]">
            <Box className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[18px] leading-[24px] font-semibold text-[#F1F5F9] tracking-tight">
            ArchGen 3D
          </span>
        </div>

        <span className="font-mono text-[12px] text-[#94A3B8]">
          CAD Studio · v1.0
        </span>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] min-h-0">
        {/* Left CAD Architectural Hero Panel */}
        <section className="hidden lg:flex flex-col justify-between cad-grid-bg border-r border-[#1E293B] p-8 relative overflow-hidden">
          <div className="flex flex-col gap-3 max-w-lg z-10">
            <span className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-[#004E5C] border border-[#06B6D4] text-[#ACEDFF] font-mono text-[11px]">
              <HardHat className="w-3.5 h-3.5" aria-hidden="true" />
              RULE-BASED PARAMETRIC STUDIO
            </span>
            <h1 className="font-display text-[36px] leading-[42px] font-bold tracking-[-0.5px] text-[#F1F5F9]">
              Rectangular Floor Plans &amp; Interactive 3D Massing.
            </h1>
            <p className="font-body text-[14px] leading-[22px] text-[#94A3B8]">
              Answer simple plot and room questions, refine your 2D SVG blueprint with instant geometry checks, inspect 3D rooms, and collaborate with verified architects.
            </p>
          </div>

          <div className="my-6 max-w-lg w-full z-10">
            <div className="rounded-md bg-[#131C31]/90 border border-[#1E293B] p-4">
              <svg
                viewBox="0 0 420 200"
                className="w-full h-auto"
                role="img"
                aria-label="ArchGen 3D CAD schematic"
              >
                <rect
                  x="30"
                  y="24"
                  width="360"
                  height="152"
                  fill="rgba(15, 23, 42, 0.78)"
                  stroke="#334155"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <rect
                  x="60"
                  y="42"
                  width="140"
                  height="116"
                  fill="#172138"
                  stroke="#06B6D4"
                  strokeWidth="1.5"
                />
                <text
                  x="130"
                  y="98"
                  textAnchor="middle"
                  fill="#F1F5F9"
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize="11"
                  fontWeight="600"
                >
                  LIVING &amp; DINING
                </text>
                <text
                  x="130"
                  y="114"
                  textAnchor="middle"
                  fill="#06B6D4"
                  fontFamily="Spline Sans Mono, monospace"
                  fontSize="10"
                >
                  18&apos; × 22&apos;
                </text>

                <rect
                  x="204"
                  y="42"
                  width="156"
                  height="64"
                  fill="#172138"
                  stroke="#1E293B"
                  strokeWidth="1.5"
                />
                <text
                  x="282"
                  y="78"
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize="11"
                  fontWeight="600"
                >
                  BEDROOMS
                </text>

                <rect
                  x="204"
                  y="110"
                  width="92"
                  height="48"
                  fill="#172138"
                  stroke="#1E293B"
                  strokeWidth="1.5"
                />
                <text
                  x="250"
                  y="138"
                  textAnchor="middle"
                  fill="#94A3B8"
                  fontFamily="Instrument Sans, sans-serif"
                  fontSize="10"
                  fontWeight="600"
                >
                  KITCHEN
                </text>

                <rect
                  x="300"
                  y="110"
                  width="60"
                  height="48"
                  fill="rgba(6, 182, 212, 0.1)"
                  stroke="#06B6D4"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                />
                <text
                  x="330"
                  y="138"
                  textAnchor="middle"
                  fill="#06B6D4"
                  fontFamily="Spline Sans Mono, monospace"
                  fontSize="10"
                >
                  SIT-OUT
                </text>
              </svg>
            </div>
          </div>

          <div className="z-10">
            <DisclaimerBanner />
          </div>
        </section>

        {/* Right Auth Panel */}
        <section className="flex items-center justify-center p-5 sm:p-8 bg-[#0F172A]">
          <div className="w-full max-w-md rounded-md bg-[#131C31] border border-[#1E293B] p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-[24px] leading-[30px] font-semibold text-[#F1F5F9]">
                  {mode === 'login' ? 'Studio Sign In' : 'Create Studio Account'}
                </h2>
                <p className="font-body text-[12px] text-[#94A3B8] mt-1">
                  Select your workspace role to continue.
                </p>
              </div>
              <div className="inline-flex rounded bg-[#080D1A] border border-[#1E293B] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setNotice('');
                  }}
                  className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#06B6D4] text-[#001F26]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setNotice('');
                  }}
                  className={`px-3 py-1 rounded-sm font-label text-[12px] font-medium transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#06B6D4] text-[#001F26]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  Register
                </button>
              </div>
            </div>

            {/* Role Selector */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-[12px] font-medium text-[#94A3B8]">
                Workspace Role
              </span>
              <div role="radiogroup" aria-label="Select role" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRole(opt.id)}
                      className={`rounded-md p-2.5 border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#004E5C] border-[#06B6D4] text-[#ACEDFF]'
                          : 'bg-[#172138] border-[#1E293B] text-[#94A3B8] hover:border-[#06B6D4] hover:text-[#F1F5F9]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`w-4 h-4 ${active ? 'text-[#06B6D4]' : ''}`} aria-hidden="true" />
                        {active && <UserCheck className="w-3.5 h-3.5 text-[#06B6D4]" aria-hidden="true" />}
                      </div>
                      <span className="font-title text-[13px] font-semibold text-[#F1F5F9]">
                        {opt.label}
                      </span>
                      <span className="font-body text-[11px] leading-[14px] text-[#94A3B8]">
                        {opt.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {mode === 'register' && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-[#94A3B8]">
                    Full Name
                  </span>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ananya Nair"
                      className="w-full rounded bg-[#080D1A] border border-[#1E293B] pl-9 pr-3 py-2 font-body text-[14px] text-[#F1F5F9] placeholder-[#94A3B8]/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                    />
                  </div>
                </label>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-[#94A3B8]">
                  Email Address
                </span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded bg-[#080D1A] border border-[#1E293B] pl-9 pr-3 py-2 font-body text-[14px] text-[#F1F5F9] placeholder-[#94A3B8]/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-[#94A3B8]">
                  Password
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded bg-[#080D1A] border border-[#1E293B] pl-9 pr-3 py-2 font-body text-[14px] text-[#F1F5F9] placeholder-[#94A3B8]/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                  />
                </div>
              </label>

              {mode === 'register' && role === 'architect' && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-[#94A3B8]">
                    Council Registration ID
                  </span>
                  <input
                    type="text"
                    value={licenseId}
                    onChange={(e) => setLicenseId(e.target.value)}
                    placeholder="COA/2021/104521"
                    className="w-full rounded bg-[#080D1A] border border-[#1E293B] px-3 py-2 font-mono text-[13px] text-[#F1F5F9] placeholder-[#94A3B8]/60 focus:border-[#06B6D4] focus:ring-1 focus:ring-[#06B6D4] focus:outline-none"
                  />
                </label>
              )}

              {error && (
                <div role="alert" className="rounded bg-[#EF4444]/15 border border-[#EF4444] px-3 py-2 font-body text-[12px] text-[#FCA5A5]">
                  {error}
                </div>
              )}

              {notice && (
                <div role="status" className="rounded bg-[#004E5C] border border-[#06B6D4] px-3 py-2 font-body text-[12px] text-[#ACEDFF]">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-[#06B6D4] text-[#001F26] font-label text-[14px] font-medium hover:bg-[#004E5C] hover:text-[#ACEDFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#06B6D4] transition-colors cursor-pointer"
              >
                <span>
                  {mode === 'login'
                    ? `Enter as ${ROLE_OPTIONS.find((r) => r.id === role)?.label}`
                    : `Register as ${ROLE_OPTIONS.find((r) => r.id === role)?.label}`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-3 border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#94A3B8]">
              <span>Quick Preview:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/wizard')}
                  className="text-[#06B6D4] hover:underline cursor-pointer"
                >
                  /wizard
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/studio')}
                  className="text-[#06B6D4] hover:underline cursor-pointer"
                >
                  /studio
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="text-[#06B6D4] hover:underline cursor-pointer"
                >
                  /admin
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
