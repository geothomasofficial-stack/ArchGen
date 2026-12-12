export const SQFT_PER_CENT = 435.6;

export const WIZARD_DEFAULTS = {
  projectName: 'Cedar Ridge Residence — Rev 2.4',
  step: 1,
  width: 40,
  length: 60,
  floors: 'g1',
  facing: 'East',
  houseStyle: 'Modern',
  kitchenStyle: 'Open',
  bedrooms: 3,
  bathrooms: 3,
  kitchen: 1,
  porch: 1,
  roof: 'Flat Modern',
  viewMode: '2d',
  zoom: 100,
};

export const HOUSE_STYLES = ['Kerala Traditional', 'Modern', 'Mixed'];
export const KITCHEN_STYLES = ['Open', 'Closed'];
export const FACING_OPTIONS = ['North', 'East', 'South', 'West'];

export const ROOF_OPTIONS = [
  { id: 'Flat Modern', subtitle: 'Parapet slab' },
  { id: 'Gabled', subtitle: 'Classic pitched' },
  { id: 'Hip Roof', subtitle: '4-slope eaves' },
  { id: 'Butterfly', subtitle: 'V-valley modern' },
];

export const WIZARD_ROOM_CONFIGS = [
  {
    key: 'bedrooms',
    label: 'Bedrooms',
    avgLabel: '~180 Sq.Ft avg',
    min: 1,
    max: 4,
    sqftEach: 180,
  },
  {
    key: 'bathrooms',
    label: 'Bathrooms',
    avgLabel: '~65 Sq.Ft avg',
    min: 1,
    max: 5,
    sqftEach: 65,
  },
  {
    key: 'kitchen',
    label: 'Kitchen',
    avgLabel: '~140 Sq.Ft avg',
    min: 1,
    max: 2,
    sqftEach: 140,
  },
  {
    key: 'porch',
    label: 'Sit-Out / Porch',
    avgLabel: '~110 Sq.Ft avg',
    min: 0,
    max: 2,
    sqftEach: 110,
  },
];

export function calculateWizardMetrics(state) {
  const plotSqFt = Math.round(state.width * state.length);
  const cents = (plotSqFt / SQFT_PER_CENT).toFixed(2);
  const buildableWidth = Math.max(0, state.width - 10);
  const buildableLength = Math.max(0, state.length - 16);
  const buildableFootprint = Math.round(buildableWidth * buildableLength);
  const floorMult = state.floors === 'g1' ? 1.45 : 1.0;
  const baseBuiltUp =
    420 +
    state.bedrooms * 180 +
    state.bathrooms * 65 +
    state.kitchen * 140 +
    state.porch * 110;
  const totalSqFt = Math.round(baseBuiltUp * floorMult);
  const perFloorSqFt = state.floors === 'g1' ? Math.round(totalSqFt * 0.54) : totalSqFt;
  const plotCoveragePct = plotSqFt > 0 ? Math.min(100, Math.round((perFloorSqFt / plotSqFt) * 100)) : 0;
  const plotTooSmall = buildableFootprint < 320 || perFloorSqFt > buildableFootprint * 1.15;

  return {
    plotSqFt,
    cents,
    buildableFootprint,
    totalSqFt,
    plotCoveragePct,
    plotTooSmall,
  };
}

export const EXTERIOR_SWATCHES = [
  { name: 'Alabaster', hex: '#E2E8F0' },
  { name: 'Sandstone', hex: '#D6C7B2' },
  { name: 'Slate', hex: '#475569' },
  { name: 'Terracotta', hex: '#9A4A3A' },
  { name: 'Sage', hex: '#647A6E' },
];

export const INTERIOR_SWATCHES = [
  { name: 'Crisp Chalk', hex: '#F8FAFC' },
  { name: 'Warm Linen', hex: '#EDE8DF' },
  { name: 'Mist Gray', hex: '#CBD5E1' },
  { name: 'Soft Sage', hex: '#D1DBD5' },
  { name: 'Deep Slate', hex: '#1E293B' },
];

export const ROOF_SWATCHES = [
  { name: 'Charcoal', hex: '#1E293B' },
  { name: 'Clay Tile', hex: '#9A3412' },
  { name: 'Zinc', hex: '#475569' },
  { name: 'Coastal', hex: '#0E7490' },
  { name: 'Obsidian', hex: '#0F172A' },
];

export const FLOOR_TEXTURES = [
  { id: 'wood', name: 'Wood', subtitle: 'Warm oak plank' },
  { id: 'tile', name: 'Vitrified Tile', subtitle: 'Matte porcelain' },
  { id: 'granite', name: 'Granite', subtitle: 'Honed dark stone' },
];

export const VIEWPORT_MODES = [
  { id: 'blueprint', label: '2D Blueprint' },
  { id: 'orbit', label: '3D Orbit' },
  { id: 'dollhouse', label: 'Dollhouse Cutaway' },
  { id: 'walk', label: 'Walk Inside' },
];

export function formatFeetInches(feetDecimal) {
  const wholeFeet = Math.floor(feetDecimal);
  const inches = Math.round((feetDecimal - wholeFeet) * 12);
  if (inches === 12) {
    return `${wholeFeet + 1}' 0"`;
  }
  return `${wholeFeet}' ${inches}"`;
}

export const DEFAULT_STUDIO_ROOMS = [
  {
    id: 'living',
    name: 'Living & Dining',
    sqft: 396,
    widthFt: 18,
    lengthFt: 22,
    dimensionsLabel: `18' 0" × 22' 0"`,
    levelLabel: 'Ground',
    floor: 'ground',
    center3D: [-9, 4.5, 4],
    planRect: { x: 0, y: 10, w: 22, h: 18 },
  },
  {
    id: 'master',
    name: 'Master Bedroom',
    sqft: 224,
    widthFt: 14,
    lengthFt: 16,
    dimensionsLabel: `14' 0" × 16' 0"`,
    levelLabel: 'G+1',
    floor: 'upper',
    center3D: [-8, 14, 2],
    planRect: { x: 2, y: 10, w: 18, h: 16 },
  },
  {
    id: 'bed2',
    name: 'Bedroom 2',
    sqft: 168,
    widthFt: 12,
    lengthFt: 14,
    dimensionsLabel: `12' 0" × 14' 0"`,
    levelLabel: 'G+1',
    floor: 'upper',
    center3D: [8, 14, -4],
    planRect: { x: 20, y: 2, w: 16, h: 14 },
  },
  {
    id: 'bed3',
    name: 'Bedroom 3',
    sqft: 156,
    widthFt: 12,
    lengthFt: 13,
    dimensionsLabel: `12' 0" × 13' 0"`,
    levelLabel: 'Ground',
    floor: 'ground',
    center3D: [12, 4.5, -7],
    planRect: { x: 22, y: 0, w: 18, h: 14 },
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    sqft: 140,
    widthFt: 10,
    lengthFt: 14,
    dimensionsLabel: `10' 0" × 14' 0"`,
    levelLabel: 'Ground',
    floor: 'ground',
    center3D: [-11, 4.5, -10],
    planRect: { x: 0, y: 0, w: 22, h: 10 },
  },
  {
    id: 'porch',
    name: 'Front Porch',
    sqft: 110,
    widthFt: 10,
    lengthFt: 11,
    dimensionsLabel: `10' 0" × 11' 0"`,
    levelLabel: 'East',
    floor: 'ground',
    center3D: [11, 3.5, 11],
    planRect: { x: 22, y: 22, w: 18, h: 10 },
  },
  {
    id: 'baths',
    name: 'Bathrooms (3)',
    sqft: 195,
    widthFt: 8,
    lengthFt: 8,
    dimensionsLabel: `8' 0" × 8' 0" avg`,
    levelLabel: 'All',
    floor: 'both',
    center3D: [11, 4.5, 2],
    planRect: { x: 22, y: 14, w: 18, h: 8 },
  },
];

export const DEFAULT_STUDIO_STATE = {
  projectName: 'Cedar Ridge Residence — Rev 2.4',
  role: 'Homeowner',
  selectedRoomId: 'living',
  viewportMode: 'orbit',
  exteriorColor: EXTERIOR_SWATCHES[0],
  interiorColor: INTERIOR_SWATCHES[0],
  roofColor: ROOF_SWATCHES[0],
  floorTexture: 'wood',
  rooms: DEFAULT_STUDIO_ROOMS,
  totalSqFt: 2516,
  submittedForReview: false,
  lastSavedAt: null,
  lastSubmittedAt: null,
};

export const INITIAL_ADMIN_PROJECTS = [
  {
    id: 'cedar',
    name: 'Cedar Ridge Residence',
    homeowner: 'Ananya Nair',
    facing: 'East Facing',
    plotWidth: 40,
    plotDepth: 60,
    plotSize: '40 × 60 ft',
    totalSqFt: 2516,
    floors: 'G+1',
    roofStyle: 'Flat Modern',
    status: 'Submitted',
    verdict: 'workable',
    rating: 4,
    feedback:
      'Setbacks meet clearance margins. Recommend widening the east porch overhang by 1.5 ft for monsoon protection.',
    submittedAt: '3h ago',
    setbacks: { front: 10, rear: 6, left: 5, right: 5 },
    rooms: ['Living & Dining', '3 Bedrooms', 'Open Kitchen', 'East Sit-Out'],
  },
  {
    id: 'banyan',
    name: 'Banyan Courtyard Villa',
    homeowner: 'Rohan Menon',
    facing: 'North Facing',
    plotWidth: 50,
    plotDepth: 80,
    plotSize: '50 × 80 ft',
    totalSqFt: 3240,
    floors: 'G+1',
    roofStyle: 'Gabled',
    status: 'Submitted',
    verdict: 'workable',
    rating: 5,
    feedback:
      'Room zoning supports cross-ventilation across living and dining. Staircase aligns cleanly across both floors.',
    submittedAt: '6h ago',
    setbacks: { front: 12, rear: 8, left: 6, right: 6 },
    rooms: ['Living & Dining', '4 Bedrooms', 'Closed Kitchen', 'Staircase Core'],
  },
  {
    id: 'oak',
    name: 'Oakwood G+1 Duplex',
    homeowner: 'Meera Krishnan',
    facing: 'South Facing',
    plotWidth: 30,
    plotDepth: 50,
    plotSize: '30 × 50 ft',
    totalSqFt: 1980,
    floors: 'G+1',
    roofStyle: 'Flat Modern',
    status: 'Reviewed',
    verdict: 'workable',
    rating: 4,
    feedback:
      'Compact rectangular footprint places staircase near entrance cleanly. All bedrooms reachable from hallway.',
    submittedAt: '1d ago',
    reviewedAt: '14h ago',
    setbacks: { front: 8, rear: 5, left: 4, right: 4 },
    rooms: ['3 Bedrooms', 'Staircase', 'Open Kitchen', '2 Bathrooms'],
  },
  {
    id: 'horizon',
    name: 'Horizon Butterfly House',
    homeowner: 'Vikram Patel',
    facing: 'West Facing',
    plotWidth: 45,
    plotDepth: 65,
    plotSize: '45 × 65 ft',
    totalSqFt: 2740,
    floors: 'G+1',
    roofStyle: 'Butterfly',
    status: 'Submitted',
    verdict: 'needs_changes',
    rating: 3,
    feedback:
      'West-facing bedrooms need wider window openings for cross-ventilation. Consider swapping utility and bath.',
    submittedAt: '9h ago',
    setbacks: { front: 10, rear: 6, left: 5, right: 5 },
    rooms: ['3 Bedrooms', 'Dining', 'Closed Kitchen', 'Porch'],
  },
  {
    id: 'veranda',
    name: 'South Veranda Bungalow',
    homeowner: 'Priya Deshmukh',
    facing: 'South Facing',
    plotWidth: 60,
    plotDepth: 70,
    plotSize: '60 × 70 ft',
    totalSqFt: 2120,
    floors: 'Ground',
    roofStyle: 'Hip Roof',
    status: 'Reviewed',
    verdict: 'workable',
    rating: 5,
    feedback:
      'Single-level rectangular layout maintains clear circulation and front sit-out orientation.',
    submittedAt: '2d ago',
    reviewedAt: '1d ago',
    setbacks: { front: 12, rear: 8, left: 6, right: 6 },
    rooms: ['Kerala Sit-Out', '3 Bedrooms', 'Dining', 'Closed Kitchen'],
  },
];

export const INITIAL_ARCHITECTS = [
  {
    id: 'arch-kavya',
    name: 'Kavya Subramanian',
    licenseNumber: 'COA/2018/94812',
    city: 'Bengaluru, KA',
    experienceYears: 9,
    specialization: 'Residential Massing & Passive Cooling',
    portfolioUrl: 'kavyastudio.arch',
    submittedAt: '4h ago',
    status: 'Pending',
    notes: 'Council of Architecture active registration submitted. 14 residential builds completed.',
    sampleProjects: 14,
  },
  {
    id: 'arch-siddharth',
    name: 'Siddharth Iyer',
    licenseNumber: 'COA/2015/67340',
    city: 'Pune, MH',
    experienceYears: 11,
    specialization: 'Compact Plots & G+1 Duplexes',
    portfolioUrl: 'iyerform.design',
    submittedAt: '12h ago',
    status: 'Pending',
    notes: 'Specializes in narrow-plot G+1 rectangular layouts and daylight planning.',
    sampleProjects: 21,
  },
  {
    id: 'arch-nisha',
    name: 'Nisha Kulkarni',
    licenseNumber: 'COA/2020/114905',
    city: 'Kochi, KL',
    experienceYears: 6,
    specialization: 'Kerala Traditional & Monsoon Roofs',
    portfolioUrl: 'nishakulkarni.in',
    submittedAt: '1d ago',
    status: 'Pending',
    notes: 'Awaiting admin verification of license documents.',
    sampleProjects: 9,
  },
  {
    id: 'arch-devika',
    name: 'Devika Menon',
    licenseNumber: 'COA/2012/51208',
    city: 'Chennai, TN',
    experienceYears: 14,
    specialization: 'Climate-Responsive Residences',
    portfolioUrl: 'menonatelier.com',
    submittedAt: '6d ago',
    status: 'Verified',
    notes: 'Approved reviewer for residential projects.',
    sampleProjects: 32,
  },
];

export const INITIAL_DESIGN_PRESETS = {
  slaHoursTarget: 24,
  materialPresets: [
    {
      id: 'ext-alabaster',
      kind: 'color',
      name: 'Alabaster Exterior',
      value: '#E2E8F0',
      description: 'Matte mineral exterior plaster finish',
      active: true,
    },
    {
      id: 'ext-terracotta',
      kind: 'color',
      name: 'Kerala Terracotta',
      value: '#9A4A3A',
      description: 'Warm clay-toned exterior wall finish',
      active: true,
    },
    {
      id: 'tile-vitrified',
      kind: 'tile',
      name: 'Vitrified Porcelain Tile',
      value: 'tile',
      description: '2x2 matte vitrified floor tile grid',
      active: true,
    },
    {
      id: 'roof-gable',
      kind: 'roof',
      name: 'Sloped Gable Roof',
      value: 'Gabled',
      description: 'Traditional pitched dual-slope geometry',
      active: true,
    },
  ],
  marginRules: [
    {
      id: 'compact',
      plotCategory: 'Compact Plot (<= 1,800 Sq.Ft)',
      frontFt: 8,
      rearFt: 5,
      sideFt: 4,
    },
    {
      id: 'midsize',
      plotCategory: 'Standard Residential (1,801 - 3,200 Sq.Ft)',
      frontFt: 10,
      rearFt: 6,
      sideFt: 5,
    },
    {
      id: 'estate',
      plotCategory: 'Large Plot (> 3,200 Sq.Ft)',
      frontFt: 12,
      rearFt: 8,
      sideFt: 6,
    },
  ],
};
