import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { generatePreviewLayout } from '../layout/previewSolver';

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

describe('ArchGen 3D CAD Studio Pages & Layout Flow', () => {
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
      if (url === '/api/projects') {
        return { ok: true, json: async () => ({ projects: [] }) };
      }
      return {
        ok: true,
        json: async () => ({ token: 'jwt-user-token', user: userPayload }),
      };
    });

    renderAt('/login');
    expect(screen.getByText('Studio Sign In')).toBeInTheDocument();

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

  it('shows pending verification error when an unverified architect signs in', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: 'Your architect account is pending admin verification.',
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
  });

  it('redirects unauthenticated users from protected routes to /login', () => {
    renderAt('/wizard');
    expect(screen.getByText('Studio Sign In')).toBeInTheDocument();
  });

  it('submits WizardPage to POST /api/projects and loads Blueprint2D in StudioPage', async () => {
    const sampleLayout = generatePreviewLayout({
      plotWidth: 40,
      plotLength: 60,
      floors: 2,
      facing: 'East',
      bedrooms: 3,
      attachedBaths: 2,
      commonBaths: 1,
      kitchenType: 'open',
      hasPorch: true,
      roofStyle: 'Flat Modern',
    }).layout;

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, opts) => {
      if (url === '/api/projects' && (!opts || opts.method !== 'POST')) {
        return { ok: true, json: async () => ({ projects: [] }) };
      }
      if (url === '/api/projects' && opts?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            project: { id: 42, title: 'Cedar Ridge Residence', plot_width: 40, plot_length: 60, floors: 2, facing: 'East', roof_style: 'Flat Modern' },
            blueprint: { id: 1, project_id: 42, version_num: 1, layout_json: sampleLayout, total_sqft: sampleLayout.totalSqFt },
            styling: { ext_wall_color: '#E2E8F0', int_wall_color: '#F8FAFC', roof_color: '#1E293B', floor_texture: 'wood' },
          }),
        };
      }
      if (url === '/api/projects/42') {
        return {
          ok: true,
          json: async () => ({
            project: { id: 42, title: 'Cedar Ridge Residence', plot_width: 40, plot_length: 60, floors: 2, facing: 'East', roof_style: 'Flat Modern', status: 'draft' },
            blueprint: { id: 1, project_id: 42, version_num: 1, layout_json: sampleLayout, total_sqft: sampleLayout.totalSqFt },
            styling: { ext_wall_color: '#E2E8F0', int_wall_color: '#F8FAFC', roof_color: '#1E293B', floor_texture: 'wood' },
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });

    renderAt('/wizard', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });

    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    // Jump to Review step and generate
    fireEvent.click(screen.getByRole('button', { name: /04\s*Review/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate 2D & 3D Plan/i }));

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Rooms' })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/projects/42',
      expect.objectContaining({ headers: { Authorization: 'Bearer jwt-user' } }),
    );
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it('redirects a homeowner visiting /admin back to /wizard', () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ projects: [] }),
    });
    renderAt('/admin', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });
    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
  });

  it('renders StudioPage at /studio?projectId=7 directly from GET /api/projects/7', async () => {
    const sampleLayout = generatePreviewLayout({
      plotWidth: 40,
      plotLength: 60,
      floors: 1,
      facing: 'South',
      bedrooms: 2,
      attachedBaths: 1,
      commonBaths: 1,
      kitchenType: 'closed',
      hasPorch: true,
      roofStyle: 'Gabled',
    }).layout;

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        project: { id: 7, title: 'South Breeze Villa', plot_width: 40, plot_length: 60, floors: 1, facing: 'South', roof_style: 'Gabled', status: 'draft' },
        blueprint: { id: 7, project_id: 7, version_num: 1, layout_json: sampleLayout, total_sqft: sampleLayout.totalSqFt },
        styling: { ext_wall_color: '#D6C7B2', int_wall_color: '#EDE8DF', roof_color: '#9A3412', floor_texture: 'tile' },
      }),
    });

    renderAt('/studio?projectId=7', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'South Breeze Villa' })).toBeInTheDocument();
    });
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it('renders AdminDashboard at /admin for authenticated architect or admin', () => {
    renderAt('/admin', {
      token: 'jwt-admin',
      user: { id: 9, full_name: 'System Admin', email: 'admin@archgen.com', role: 'admin' },
    });
    expect(screen.getByRole('heading', { name: 'Submitted House Plans' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });
});
