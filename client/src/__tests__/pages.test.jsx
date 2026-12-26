import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import apiClient from '../api/apiClient';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { generatePreviewLayout } from '../layout/previewSolver';
import { buildResidenceModel } from '../three/buildResidenceModel';
import { computeSunLightParams } from '../three/sunLighting';
import {
  clampWalkPosition,
  computeWalkBounds,
  getCameraPresetForState,
} from '../three/walkthroughCamera';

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
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { token: 'jwt-user-token', user: userPayload },
    });
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: { user: userPayload } };
      }
      if (url === '/projects') {
        return { data: { projects: [] } };
      }
      return { data: {} };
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
    expect(postSpy).toHaveBeenCalledWith('/auth/login', {
      email: 'ananya@example.com',
      password: 'password123',
    });
  });

  it('redirects architect and admin users to /admin on login', async () => {
    const archPayload = {
      id: 2,
      full_name: 'Devika Menon',
      email: 'devika@arch.in',
      role: 'architect',
      is_verified: true,
    };
    vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { token: 'jwt-arch-token', user: archPayload },
    });
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/auth/me') {
        return { data: { user: archPayload } };
      }
      if (url === '/projects') {
        return { data: { projects: [] } };
      }
      return { data: {} };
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
    vi.spyOn(apiClient, 'post').mockRejectedValueOnce({
      response: {
        data: { error: 'Your architect account is pending admin verification.' },
      },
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

    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/projects') {
        return { data: { projects: [] } };
      }
      if (url === '/projects/42') {
        return {
          data: {
            project: {
              id: 42,
              title: 'Cedar Ridge Residence',
              plot_width: 40,
              plot_length: 60,
              floors: 2,
              facing: 'East',
              roof_style: 'Flat Modern',
              status: 'draft',
            },
            blueprint: {
              id: 1,
              project_id: 42,
              version_num: 1,
              layout_json: sampleLayout,
              total_sqft: sampleLayout.totalSqFt,
            },
            styling: {
              ext_wall_color: '#E2E8F0',
              int_wall_color: '#F8FAFC',
              roof_color: '#1E293B',
              floor_texture: 'wood',
            },
            reviews: [],
          },
        };
      }
      return { data: {} };
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        project: {
          id: 42,
          title: 'Cedar Ridge Residence',
          plot_width: 40,
          plot_length: 60,
          floors: 2,
          facing: 'East',
          roof_style: 'Flat Modern',
        },
        blueprint: {
          id: 1,
          project_id: 42,
          version_num: 1,
          layout_json: sampleLayout,
          total_sqft: sampleLayout.totalSqFt,
        },
        styling: {
          ext_wall_color: '#E2E8F0',
          int_wall_color: '#F8FAFC',
          roof_color: '#1E293B',
          floor_texture: 'wood',
        },
      },
    });

    renderAt('/wizard', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });

    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('No saved projects yet')).toBeInTheDocument();
    });
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Enter residence name/i), {
      target: { value: 'Cedar Ridge Residence' },
    });
    fireEvent.click(screen.getByRole('button', { name: /04\s*Review/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate 2D & 3D Plan/i }));

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Rooms' })).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    expect(postSpy).toHaveBeenCalledWith(
      '/projects',
      expect.objectContaining({ title: 'Cedar Ridge Residence', plotWidth: 40, plotLength: 60 }),
      expect.any(Object),
    );
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it('redirects a homeowner visiting /admin back to /wizard', () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { projects: [] } });
    renderAt('/admin', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });
    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
  });

  it('persists StudioPage room edits, material changes, and submission to backend APIs', async () => {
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

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        project: {
          id: 7,
          title: 'South Breeze Villa',
          plot_width: 40,
          plot_length: 60,
          floors: 1,
          facing: 'South',
          roof_style: 'Gabled',
          status: 'draft',
        },
        blueprint: {
          id: 77,
          project_id: 7,
          version_num: 1,
          layout_json: sampleLayout,
          total_sqft: sampleLayout.totalSqFt,
        },
        styling: {
          ext_wall_color: '#D6C7B2',
          int_wall_color: '#EDE8DF',
          roof_color: '#9A3412',
          floor_texture: 'tile',
        },
        reviews: [],
      },
    });
    const putSpy = vi.spyOn(apiClient, 'put').mockResolvedValue({
      data: { blueprint: { id: 77, layout_json: sampleLayout } },
    });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValue({
      data: { styling: { ext_wall_color: '#475569' } },
    });
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { project: { id: 7, status: 'submitted' } },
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

    fireEvent.change(screen.getByLabelText('Room label'), {
      target: { value: 'Formal Living' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Room Layout/i }));

    await waitFor(() => {
      expect(putSpy).toHaveBeenCalledWith(
        '/blueprints/77',
        expect.objectContaining({
          layout_json: expect.objectContaining({
            rooms: expect.arrayContaining([expect.objectContaining({ name: 'Formal Living' })]),
          }),
        }),
        expect.any(Object),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Exterior Slate' }));
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/blueprints/77/style',
        { ext_wall_color: '#475569' },
        expect.any(Object),
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit to Architect/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Submission/i }));
    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith(
        '/projects/7/submit',
        { note: '' },
        expect.any(Object),
      );
    });
  });

  it('loads AdminDashboard projects and architects and verifies an architect', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/projects') {
        return {
          data: {
            projects: [
              {
                id: 5,
                title: 'Oakwood Duplex',
                owner_name: 'Meera Krishnan',
                plot_width: 40,
                plot_length: 60,
                floors: 2,
                facing: 'East',
                roof_style: 'Flat Modern',
                status: 'submitted',
                total_sqft: 2100,
                layout_json: {
                  buildable: { margins: { front: 3, rear: 2, sides: 2 } },
                  rooms: [{ name: 'Living & Dining' }],
                },
              },
            ],
          },
        };
      }
      if (url === '/admin/architects') {
        return {
          data: {
            architects: [
              {
                id: 12,
                full_name: 'Kavya Subramanian',
                email: 'kavya@arch.in',
                role: 'architect',
                is_verified: false,
                created_at: '2026-12-10T00:00:00Z',
              },
            ],
          },
        };
      }
      return { data: {} };
    });

    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        architect: {
          id: 12,
          full_name: 'Kavya Subramanian',
          email: 'kavya@arch.in',
          role: 'architect',
          is_verified: true,
        },
      },
    });

    renderAt('/admin', {
      token: 'jwt-admin',
      user: { id: 9, full_name: 'System Admin', email: 'admin@archgen.com', role: 'admin' },
    });

    await waitFor(() => {
      expect(screen.getAllByText('Oakwood Duplex').length).toBeGreaterThan(0);
    });
    expect(screen.getByRole('heading', { name: 'Submitted House Plans' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Verify Architects/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Kavya Subramanian').length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/admin/architects/12/verify',
        {},
        expect.any(Object),
      );
    });
  });

  it('calls POST /api/blueprints/:id/ai-suggest and applies suggested colors via PATCH', async () => {
    const sampleLayout = generatePreviewLayout({
      plotWidth: 40,
      plotLength: 60,
      floors: 1,
      facing: 'East',
      bedrooms: 2,
      attachedBaths: 1,
      commonBaths: 1,
      kitchenType: 'open',
      hasPorch: true,
      roofStyle: 'Gabled',
    }).layout;

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        project: {
          id: 9,
          title: 'Kerala Courtyard',
          plot_width: 40,
          plot_length: 60,
          floors: 1,
          facing: 'East',
          roof_style: 'Gabled',
          status: 'draft',
        },
        blueprint: {
          id: 99,
          project_id: 9,
          version_num: 1,
          layout_json: sampleLayout,
          total_sqft: sampleLayout.totalSqFt,
        },
        styling: {
          ext_wall_color: '#E2E8F0',
          int_wall_color: '#F8FAFC',
          roof_color: '#1E293B',
          floor_texture: 'wood',
        },
        reviews: [],
      },
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        source: 'deterministic',
        suggestion: {
          ext_wall_color: '#9A4A3A',
          int_wall_color: '#EDE8DF',
          roof_color: '#9A3412',
          floor_texture: 'wood',
          explanation:
            'This single-floor East-facing layout pairs warm Kerala terracotta walls with linen interiors for monsoon contrast.',
        },
      },
    });
    const patchSpy = vi.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      data: {
        styling: {
          ext_wall_color: '#9A4A3A',
          int_wall_color: '#EDE8DF',
          roof_color: '#9A3412',
          floor_texture: 'wood',
        },
      },
    });

    renderAt('/studio?projectId=9', {
      token: 'jwt-user',
      user: { id: 1, full_name: 'Ananya', email: 'ananya@example.com', role: 'user' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kerala Courtyard' })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Optional AI design assistant'), {
      target: { value: 'Suggest a warm Kerala exterior color palette' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI assistant' }));

    await waitFor(() => {
      expect(screen.getByText(/warm Kerala terracotta walls/i)).toBeInTheDocument();
    });
    expect(postSpy).toHaveBeenCalledWith(
      '/blueprints/99/ai-suggest',
      expect.objectContaining({ prompt: 'Suggest a warm Kerala exterior color palette' }),
      expect.any(Object),
    );

    fireEvent.click(screen.getByRole('button', { name: /Apply Suggested Colors/i }));
    await waitFor(() => {
      expect(patchSpy).toHaveBeenCalledWith(
        '/blueprints/99/style',
        {
          ext_wall_color: '#9A4A3A',
          int_wall_color: '#EDE8DF',
          roof_color: '#9A3412',
          floor_texture: 'wood',
        },
        expect.any(Object),
      );
    });
    expect(screen.getByText('Terracotta')).toBeInTheDocument();
  });

  it('starts Walk Inside camera at y=5.5ft in Living Room and clamps movement inside footprint', () => {
    const rooms = [
      { id: 'living', name: 'Living Room', floor: 'ground', widthFt: 18, lengthFt: 14, center3D: [-8, 4.5, 6] },
      { id: 'kitchen', name: 'Kitchen', floor: 'ground', widthFt: 12, lengthFt: 10, center3D: [-10, 4.5, -8] },
      { id: 'bed_f1_1', name: 'Master Bedroom', floor: 'ground', widthFt: 14, lengthFt: 12, center3D: [8, 4.5, -6] },
    ];

    const preset = getCameraPresetForState('walk', rooms[0], rooms);
    expect(preset.pos[1]).toBe(5.5);
    expect(preset.pos[0]).toBe(-8);
    expect(preset.pos[2]).toBe(6);

    const bounds = computeWalkBounds(rooms);
    const outOfBounds = clampWalkPosition(100, -100, bounds);
    expect(outOfBounds.x).toBeLessThanOrEqual(bounds.maxX);
    expect(outOfBounds.z).toBeGreaterThanOrEqual(bounds.minZ);

    const nextRoomPreset = getCameraPresetForState('walk', rooms[2], rooms);
    expect(nextRoomPreset.pos[1]).toBe(5.5);
    expect(nextRoomPreset.pos[0]).toBe(8);
    expect(nextRoomPreset.pos[2]).toBe(-6);
  });

  it('shows empty states in AdminDashboard when database returns zero projects or architects', async () => {
    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/projects') return { data: { projects: [] } };
      if (url === '/admin/architects') return { data: { architects: [] } };
      return { data: {} };
    });

    renderAt('/admin', {
      token: 'jwt-admin',
      user: { id: 9, full_name: 'System Admin', email: 'admin@archgen.com', role: 'admin' },
    });

    await waitFor(() => {
      expect(screen.getByText('No pending reviews')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Verify Architects/i }));
    await waitFor(() => {
      expect(screen.getByText('No architect requests')).toBeInTheDocument();
    });
  });

  it('procedurally extrudes 3D residence geometry directly from layout_json rooms', () => {
    const customLayout = generatePreviewLayout({
      plotWidth: 50,
      plotLength: 70,
      floors: 2,
      facing: 'North',
      bedrooms: 4,
      attachedBaths: 2,
      commonBaths: 1,
      kitchenType: 'closed',
      hasPorch: true,
      roofStyle: 'Hip Roof',
    }).layout;

    const model = buildResidenceModel(true, 1, customLayout.rooms, customLayout);
    expect(model.clickTargets).toHaveLength(customLayout.rooms.length);
    expect(model.clickTargets.map((t) => t.userData.roomId)).toEqual(
      customLayout.rooms.map((r) => r.id),
    );
    expect(model.interiorLightAnchors?.ground).toHaveLength(3);
    expect(model.interiorLightAnchors?.upper).toHaveLength(3);
    model.dispose();
  });

  it('computes dynamic Morning, Noon, and Golden Hour sun angles and colors', () => {
    const morning = computeSunLightParams(10);
    const noon = computeSunLightParams(50);
    const golden = computeSunLightParams(90);

    expect(morning.label).toBe('Morning');
    expect(noon.label).toBe('Noon');
    expect(golden.label).toBe('Golden Hour');

    expect(noon.position[1]).toBeGreaterThan(morning.position[1]);
    expect(noon.position[1]).toBeGreaterThan(golden.position[1]);
    expect(morning.position[0]).toBeGreaterThan(0);
    expect(golden.position[0]).toBeLessThan(0);
    expect(golden.sunHex).not.toBe(noon.sunHex);
  });
});
