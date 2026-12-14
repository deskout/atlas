import { OneOnOneStatus } from '../../people/model/person';

export interface OneOnOne {
  id?: number;
  personId: number;
  /** yyyy-MM-dd */
  day: string;
  /** Evaluación sin reunión: no cuenta como 1:1 y el ánimo pasa a ser la valoración */
  evaluation: boolean;
  mood: number | null;
  topics: string;
  agreements: string;
  quality: string;
  efficiency: string;
  deadlines: string;
  improvements: string;
  strengths: string;
  privateNotes: string;
  personName?: string;
}

export interface PersonOneOnOnes {
  personId: number;
  name: string;
  frequencyDays: number;
  status: OneOnOneStatus;
}

/** Apartados de la valoración del 1:1, en el orden en que se enseñan */
export const ASSESSMENT = [
  { key: 'quality', label: 'Calidad' },
  { key: 'efficiency', label: 'Eficiencia' },
  { key: 'deadlines', label: 'Plazos' },
  { key: 'improvements', label: 'Mejoras' },
  { key: 'strengths', label: 'Fortalezas' },
] as const;

export type AssessmentKey = (typeof ASSESSMENT)[number]['key'];

export const MOODS: Record<number, { emoji: string; label: string }> = {
  1: { emoji: '😟', label: 'Mal' },
  2: { emoji: '🙁', label: 'Regular' },
  3: { emoji: '😐', label: 'Normal' },
  4: { emoji: '🙂', label: 'Bien' },
  5: { emoji: '😄', label: 'Muy bien' },
};
