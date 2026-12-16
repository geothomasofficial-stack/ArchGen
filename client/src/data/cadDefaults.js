export const SQFT_PER_CENT = 435.6;

export const SETBACK_CONSTANTS = {
  front: 3,
  rear: 2,
  sides: 2,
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
