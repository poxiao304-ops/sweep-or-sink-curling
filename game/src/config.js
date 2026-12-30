// SWEEP OR SINK — sheet geometry, physics tuning and theme tokens.

export const SHEET = {
  hackX: 0,
  hogX: 22,
  teeX: 34.75,
  backX: 42.1,
  length: 46,
  halfWidth: 2.15,
  houseRings: [
    { r: 1.829, fill: '#1565c0' },
    { r: 1.219, fill: '#f5f7fa' },
    { r: 0.61, fill: '#c62828' },
    { r: 0.152, fill: '#f5f7fa' },
  ],
};

export const STONE_RADIUS = 0.145;
export const STONE_COUNT_PER_END = 8;

export const PHYS = {
  baseFriction: 0.0092,
  sweepFrictionDrop: 0.1,
  overheatRise: 0.45,
  curlStrength: 0.0035,
  curlRamp: 0.55,
  restitution: 0.88,
  stopSpeed: 0.035,
  gravity: 9.81,
  maxReleaseSpeed: 4.2,
  minReleaseSpeed: 1.15,
  sweepLateral: 0.018,
  heatGain: 0.4,
  heatCool: 0.35,
  heatMax: 100,
  meltThreshold: 72,
  timeScale: 4.0,
};

export const TEAMS = {
  red: { id: 'red', name: 'EMBER', color: '#e53935', rim: '#8e1f1c', text: '#ff8a80' },
  blue: { id: 'blue', name: 'GLACIER', color: '#1e88e5', rim: '#0d47a1', text: '#82b1ff' },
};

export const THEME = {
  arena: '#0a1628',
  arena2: '#12233d',
  woodDark: '#2b1c10',
  wood: '#5d3a1a',
  woodLight: '#8b5a2b',
  ice: '#dceef7',
  iceShade: '#c3dcea',
  iceLine: '#b4302f',
  hogLine: '#b4302f',
  teeLine: '#1565c0',
  sweepGlow: '#ff8f00',
  sweepHot: '#ff5722',
  sweepMelt: '#4fc3f7',
  preview: '#4dd0e1',
  panel: '#0d1b2e',
  panel2: '#132742',
  panelEdge: '#23405f',
  text: '#e8eef5',
  dim: '#7d93a8',
  gold: '#ffd54f',
  good: '#66bb6a',
  bad: '#ef5350',
};

export const AI_LEVELS = {
  club: {
    id: 'club',
    label: 'CLUB',
    aimNoise: 0.22,
    weightNoise: 0.12,
    sweepSkill: 0.55,
    tactic: 0.55,
    previewLen: 0.75,
  },
  olympic: {
    id: 'olympic',
    label: 'OLYMPIC',
    aimNoise: 0.07,
    weightNoise: 0.05,
    sweepSkill: 0.92,
    tactic: 0.95,
    previewLen: 0.5,
  },
  rookie: {
    id: 'rookie',
    label: 'ROOKIE',
    aimNoise: 0.3,
    weightNoise: 0.18,
    sweepSkill: 0.18,
    tactic: 0.2,
    previewLen: 1.0,
  },
};

export const CHALLENGE_COUNT = 12;
