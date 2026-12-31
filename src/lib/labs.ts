import type { LabName } from '../types';

export interface LabConfig {
  id: LabName;
  shortLabel: string;
  /** CSS variable name that adapts across light & dark color schemes */
  cssVar: string;
  /** Accessible fallback hex for light mode */
  lightColor: string;
  /** Accessible fallback hex for dark mode */
  darkColor: string;
  marker:
    | 'circle'
    | 'diamond'
    | 'square'
    | 'triangle'
    | 'pentagon'
    | 'hexagon'
    | 'star'
    | 'cross';
}

export const LABS: LabConfig[] = [
  {
    id: 'OpenAI',
    shortLabel: 'OpenAI',
    cssVar: 'var(--lab-openai)',
    lightColor: '#0E8F6E',
    darkColor: '#34D399',
    marker: 'circle',
  },
  {
    id: 'Anthropic',
    shortLabel: 'Anthropic',
    cssVar: 'var(--lab-anthropic)',
    lightColor: '#C85A32',
    darkColor: '#F28B66',
    marker: 'diamond',
  },
  {
    id: 'Google DeepMind',
    shortLabel: 'DeepMind',
    cssVar: 'var(--lab-deepmind)',
    lightColor: '#2563EB',
    darkColor: '#60A5FA',
    marker: 'square',
  },
  {
    id: 'Meta',
    shortLabel: 'Meta',
    cssVar: 'var(--lab-meta)',
    lightColor: '#7C3AED',
    darkColor: '#C084FC',
    marker: 'triangle',
  },
  {
    id: 'SpaceXAI',
    shortLabel: 'SpaceXAI',
    cssVar: 'var(--lab-spacexai)',
    lightColor: '#E11D48',
    darkColor: '#FB7185',
    marker: 'pentagon',
  },
  {
    id: 'Nvidia',
    shortLabel: 'Nvidia',
    cssVar: 'var(--lab-nvidia)',
    lightColor: '#4D9E00',
    darkColor: '#84CC16',
    marker: 'hexagon',
  },
  {
    id: 'Amazon',
    shortLabel: 'Amazon',
    cssVar: 'var(--lab-amazon)',
    lightColor: '#B45309',
    darkColor: '#FBBF24',
    marker: 'star',
  },
  {
    id: 'Thinking Machines',
    shortLabel: 'Thinking Machines',
    cssVar: 'var(--lab-thinking-machines)',
    lightColor: '#0891B2',
    darkColor: '#22D3EE',
    marker: 'cross',
  },
];

export const LAB_MAP: Record<LabName, LabConfig> = Object.fromEntries(
  LABS.map((lab) => [lab.id, lab])
) as Record<LabName, LabConfig>;
