import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Box,
  Compass,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { getRedirectPathForRole, useAuth } from '../context/authUtils';

const ROLE_OPTIONS = [
  {
    id: 'user',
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
    subtitle: 'Verify architects, manage presets & oversee platform',
    icon: ShieldCheck,
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, register, loading } = useAuth();
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('user');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e) => {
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
      setError('Admin accounts are seeded in the database and cannot self-register.');
      return;
    }

    try {
      if (mode === 'login') {
        const data = await login({ email: email.trim(), password });
        navigate(getRedirectPathForRole(data.user.role), { replace: true });
      } else {
        const data = await register({
          full_name: name.trim(),
          email: email.trim(),
          password,
          role,
        });
        if (data.token && data.user) {
          navigate(getRedirectPathForRole(data.user.role), { replace: true });
        } else {
          setNotice(
            data.message ||
              'Architect account created and pending admin verification before sign-in.',
          );
          setPassword('');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-body antialiased">
      <header className="h-14 shrink-0 bg-[#FFFFFF] border-b border-[#E7E5E4] px-5 flex items-center justify-between gap-4 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-[#FFF7ED] border border-[#C2410C]/35 flex items-center justify-center text-[#C2410C]">
            <Box className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[18px] leading-6 font-semibold text-[#1C1917] tracking-tight">
            ArchGen 3D
          </span>
        </div>

        <span className="font-mono text-[12px] text-[#57534E]">
          Architectural Studio · v1.0
        </span>
      </header>

      <main className="flex-1 cad-grid-bg flex flex-col items-center justify-center p-5 sm:p-8 gap-5">
        <div className="w-full max-w-lg rounded-xl bg-[#FFFFFF] border border-[#E7E5E4] p-6 sm:p-8 shadow-[0_12px_36px_rgba(28,25,23,0.06)] flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#C2410C] font-medium">
                Parametric House Studio
              </span>
              <h1 className="font-headline text-[24px] leading-7.5 font-semibold text-[#1C1917] mt-0.5">
                {mode === 'login' ? 'Studio Sign In' : 'Create Studio Account'}
              </h1>
              <p className="font-body text-[13px] text-[#57534E] mt-1">
                Select your workspace role to continue.
              </p>
            </div>

            <div className="inline-flex rounded-lg bg-[#F3F1EC] border border-[#E7E5E4] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className={`px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#C2410C] text-white shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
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
                className={`px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#C2410C] text-white shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {/* Role Selector */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-[12px] font-medium text-[#57534E]">
              Workspace Role
            </span>
            <div role="radiogroup" aria-label="Select role" className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                    className={`rounded-lg p-3 border text-left flex flex-col gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FFF7ED] border-[#C2410C] text-[#1C1917] shadow-xs'
                        : 'bg-[#FAF9F6] border-[#E7E5E4] text-[#57534E] hover:border-[#C2410C]/60 hover:text-[#1C1917]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${active ? 'text-[#C2410C]' : 'text-[#57534E]'}`} aria-hidden="true" />
                      {active && <UserCheck className="w-3.5 h-3.5 text-[#C2410C]" aria-hidden="true" />}
                    </div>
                    <span className="font-title text-[13px] font-semibold text-[#1C1917]">
                      {opt.label}
                    </span>
                    <span className="font-body text-[11px] leading-3.5 text-[#57534E]">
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
                <span className="font-label text-[12px] font-medium text-[#57534E]">
                  Full Name
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-md bg-[#FAF9F6] border border-[#E7E5E4] pl-9 pr-3 py-2 font-body text-[14px] text-[#1C1917] placeholder-[#57534E]/60 focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-[#57534E]">
                Email Address
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md bg-[#FAF9F6] border border-[#E7E5E4] pl-9 pr-3 py-2 font-body text-[14px] text-[#1C1917] placeholder-[#57534E]/60 focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-[#57534E]">
                Password
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#57534E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md bg-[#FAF9F6] border border-[#E7E5E4] pl-9 pr-3 py-2 font-body text-[14px] text-[#1C1917] placeholder-[#57534E]/60 focus:bg-[#FFFFFF] focus:border-[#C2410C] focus:ring-1 focus:ring-[#C2410C] focus:outline-none"
                />
              </div>
            </label>

            {mode === 'register' && role === 'architect' && (
              <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 font-body text-[12px] text-amber-900">
                Architect accounts start as <span className="text-[#C2410C] font-mono font-medium">unverified</span> until approved by an Admin.
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-md bg-red-50 border border-red-200 px-3 py-2 font-body text-[12px] text-red-700">
                {error}
              </div>
            )}

            {notice && (
              <div role="status" className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 font-body text-[12px] text-emerald-800">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#C2410C] text-white font-label text-[14px] font-medium hover:bg-[#9A3412] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] focus-visible:ring-offset-1 transition-colors shadow-xs cursor-pointer"
            >
              <span>
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? `Sign In as ${ROLE_OPTIONS.find((r) => r.id === role)?.label}`
                    : `Register as ${ROLE_OPTIONS.find((r) => r.id === role)?.label}`}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>

        <DisclaimerBanner compact />
      </main>
    </div>
  );
}
