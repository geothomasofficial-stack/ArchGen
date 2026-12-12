import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';

const DISCLAIMER = 'Visualisation only. Not for construction or approval.';

function renderAt(route) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <AppRoutes />
    </MemoryRouter>,
  );
}

describe('ArchGen 3D CAD Studio Pages', () => {
  it('renders LoginPage at /login with all three roles and sign-in/register toggle', () => {
    renderAt('/login');
    expect(screen.getByText('Studio Sign In')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Homeowner/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Architect/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Admin/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Register' }));
    expect(screen.getByText('Create Studio Account')).toBeInTheDocument();
  });

  it('renders WizardPage at /wizard with Cents converter, step navigation, and disclaimer', () => {
    renderAt('/wizard');
    expect(screen.getByText('House Requirement Wizard')).toBeInTheDocument();
    expect(screen.getByText('Cents-to-Sq.Ft Converter')).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(screen.getByText('Room Program')).toBeInTheDocument();
  });

  it('renders StudioPage at /studio with Rooms, Viewport modes, Material sidebar, and disclaimer', () => {
    renderAt('/studio');
    expect(screen.getByRole('heading', { name: 'Rooms' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Material & Color' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2D Blueprint' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '3D Orbit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dollhouse Cutaway' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Walk Inside' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '2D Blueprint' }));
    expect(screen.getByRole('img', { name: /Interactive 2D CAD architectural floorplan/i })).toBeInTheDocument();
  });

  it('renders AdminDashboard at /admin with Submitted Projects, Verify Architects, Design Presets, and disclaimer', () => {
    renderAt('/admin');
    expect(screen.getByRole('heading', { name: 'Submitted House Plans' })).toBeInTheDocument();
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Verify Architects/i }));
    expect(screen.getByRole('heading', { name: 'Verify Architects' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Design Presets/i }));
    expect(screen.getByRole('heading', { name: 'Design & Material Presets' })).toBeInTheDocument();
  });
});
