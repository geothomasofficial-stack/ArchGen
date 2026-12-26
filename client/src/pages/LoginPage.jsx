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
    <div className="min-h-screen flex flex-col bg-alabaster text-charcoal font-body antialiased">
      <header className="h-14 shrink-0 bg-surface border-b border-warm-border px-5 flex items-center justify-between gap-4 shadow-[0_1px_3px_rgba(28,25,23,0.04)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-terracotta-soft border border-terracotta/35 flex items-center justify-center text-terracotta">
            <Box className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-headline text-[18px] leading-6 font-semibold text-charcoal tracking-tight">
            ArchGen 3D
          </span>
        </div>

        <span className="font-mono text-[12px] text-warm-slate">
          Architectural Studio · v1.0
        </span>
      </header>

      <main className="flex-1 cad-grid-bg flex flex-col items-center justify-center p-5 sm:p-8 gap-5">
        <div className="w-full max-w-lg rounded-xl bg-surface border border-warm-border p-6 sm:p-8 shadow-[0_12px_36px_rgba(28,25,23,0.06)] flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-wider text-terracotta font-medium">
                Parametric House Studio
              </span>
              <h1 className="font-headline text-[24px] leading-7.5 font-semibold text-charcoal mt-0.5">
                {mode === 'login' ? 'Studio Sign In' : 'Create Studio Account'}
              </h1>
              <p className="font-body text-[13px] text-warm-slate mt-1">
                Select your workspace role to continue.
              </p>
            </div>

            <div className="inline-flex rounded-lg bg-stone border border-warm-border p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className={`px-3 py-1 rounded-md font-label text-[12px] font-medium transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-terracotta text-white shadow-xs'
                    : 'text-warm-slate hover:text-charcoal'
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
                    ? 'bg-terracotta text-white shadow-xs'
                    : 'text-warm-slate hover:text-charcoal'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {/* Role Selector */}
          <div className="flex flex-col gap-2">
            <span className="font-label text-[12px] font-medium text-warm-slate">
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
                        ? 'bg-terracotta-soft border-terracotta text-charcoal shadow-xs'
                        : 'bg-alabaster border-warm-border text-warm-slate hover:border-terracotta/60 hover:text-charcoal'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className={`w-4 h-4 ${active ? 'text-terracotta' : 'text-warm-slate'}`} aria-hidden="true" />
                      {active && <UserCheck className="w-3.5 h-3.5 text-terracotta" aria-hidden="true" />}
                    </div>
                    <span className="font-title text-[13px] font-semibold text-charcoal">
                      {opt.label}
                    </span>
                    <span className="font-body text-[11px] leading-3.5 text-warm-slate">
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
                <span className="font-label text-[12px] font-medium text-warm-slate">
                  Full Name
                </span>
                <div className="relative">
                  <User className="w-4 h-4 text-warm-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-md bg-alabaster border border-warm-border pl-9 pr-3 py-2 font-body text-[14px] text-charcoal placeholder-warm-slate/60 focus:bg-surface focus:border-terracotta focus:ring-1 focus:ring-terracotta focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-warm-slate">
                Email Address
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-warm-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-md bg-alabaster border border-warm-border pl-9 pr-3 py-2 font-body text-[14px] text-charcoal placeholder-warm-slate/60 focus:bg-surface focus:border-terracotta focus:ring-1 focus:ring-terracotta focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] font-medium text-warm-slate">
                Password
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-warm-slate absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-md bg-alabaster border border-warm-border pl-9 pr-3 py-2 font-body text-[14px] text-charcoal placeholder-warm-slate/60 focus:bg-surface focus:border-terracotta focus:ring-1 focus:ring-terracotta focus:outline-none"
                />
              </div>
            </label>

            {mode === 'register' && role === 'architect' && (
              <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 font-body text-[12px] text-amber-900">
                Architect accounts start as <span className="text-terracotta font-mono font-medium">unverified</span> until approved by an Admin.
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
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-terracotta text-white font-label text-[14px] font-medium hover:bg-terracotta-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-1 transition-colors shadow-xs cursor-pointer"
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
