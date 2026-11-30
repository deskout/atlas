import { OneOnOneStatus } from '../../people/model/person';

export interface OneOnOne {
  id?: number;
  personId: number;
  /** yyyy-MM-dd */
  day: string;
  mood: number | null;
  topics: string;
  agreements: string;
  privateNotes: string;
  personName?: string;
}

export interface PersonOneOnOnes {
  personId: number;
  name: string;
  frequencyDays: number;
  status: OneOnOneStatus;
}

export const MOODS: Record<number, { emoji: string; label: string }> = {
  1: { emoji: '😟', label: 'Mal' },
  2: { emoji: '🙁', label: 'Regular' },
  3: { emoji: '😐', label: 'Normal' },
  4: { emoji: '🙂', label: 'Bien' },
  5: { emoji: '😄', label: 'Muy bien' },
};
