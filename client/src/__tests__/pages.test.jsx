import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';

const DISCLAIMER = 'Visualisation only. Not for construction or approval.';

function renderAt(route, initialAuth = null) {
  return render(
    <AuthProvider initialAuth={initialAuth}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('ArchGen 3D CAD Studio Pages & Auth', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders LoginPage at /login and redirects user to /wizard on login', async () => {
    const userPayload = {
      id: 1,
      full_name: 'Ananya Nair',
      email: 'ananya@example.com',
      role: 'user',
      is_verified: true,
    };
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/auth/me') {
        return { ok: true, json: async () => ({ user: userPayload }) };
      }
      return {
        ok: true,
        json: async () => ({ token: 'jwt-user-token', user: userPayload }),
      };
    });

    renderAt('/login');
    expect(screen.getByText('Studio Sign In')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Homeowner/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Architect/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Admin/i })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'ananya@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In as Homeowner/i }));

    await waitFor(
      () => {
        expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('redirects architect and admin users to /admin on login', async () => {
    const archPayload = {
      id: 2,
      full_name: 'Devika Menon',
      email: 'devika@arch.in',
      role: 'architect',
      is_verified: true,
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/auth/me') {
        return { ok: true, json: async () => ({ user: archPayload }) };
      }
      return {
        ok: true,
        json: async () => ({ token: 'jwt-arch-token', user: archPayload }),
      };
    });

    renderAt('/login');
    fireEvent.click(screen.getByRole('radio', { name: /^Architect/i }));
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'devika@arch.in' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In as Architect/i }));

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Submitted House Plans' })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it('shows pending verification error when an unverified architect signs in and notice on register', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          error: 'Your architect account is pending admin verification.',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'Architect account registered and pending admin verification.',
          token: null,
          user: { id: 2, full_name: 'Kavya', email: 'kavya@arch.in', role: 'architect', is_verified: false },
        }),
      });

    renderAt('/login');
    fireEvent.click(screen.getByRole('radio', { name: /^Architect/i }));
    fireEvent.change(screen.getByPlaceholderText('name@example.com'), {
      target: { value: 'kavya@arch.in' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'password123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Sign In as Architect/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/pending admin verification/i);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    fireEvent.change(screen.getByPlaceholderText('Ananya Nair'), {
      target: { value: 'Kavya Subramanian' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Register as Architect/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/pending admin verification/i);
    });
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    renderAt('/wizard');
    expect(screen.getByText('Studio Sign In')).toBeInTheDocument();
  });

  it('renders WizardPage for authenticated user and enforces role isolation on /admin', () => {
    renderAt('/wizard', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });
    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
    expect(screen.getByText('Cents-to-Sq.Ft Converter')).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText('Room Program')).toBeInTheDocument();
  });

  it('redirects a homeowner visiting /admin back to /wizard', () => {
    renderAt('/admin', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });
    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
  });

  it('renders StudioPage at /studio for authenticated user with disclaimer', () => {
    renderAt('/studio', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });
    expect(screen.getByRole('heading', { name: 'Rooms' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Material & Color' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2D Blueprint' }));
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
  });

  it('renders AdminDashboard at /admin for authenticated architect or admin', () => {
    renderAt('/admin', {
      token: 'jwt-admin',
      user: { id: 9, full_name: 'System Admin', email: 'admin@archgen.com', role: 'admin' },
    });
    expect(screen.getByRole('heading', { name: 'Submitted House Plans' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Verify Architects/i }));
    expect(screen.getByRole('heading', { name: 'Verify Architects' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Design Presets/i }));
    expect(screen.getByRole('heading', { name: 'Design & Material Presets' })).toBeInTheDocument();
  });
});
