export type GoalStatus = 'INTERESTED' | 'IN_PROGRESS' | 'DONE' | 'DISCARDED';

export interface Skill {
  id?: number;
  name: string;
  category: string | null;
  /** Personas activas con nivel >= 3 */
  experts?: string[];
}

export interface SkillLevel {
  personId: number;
  skillId: number;
  level: number;
}

export interface SkillMatrix {
  skills: Skill[];
  people: { id: number; name: string }[];
  levels: SkillLevel[];
  goals: { personId: number; skillId: number; targetLevel: number }[];
}

export interface LearningGoal {
  id?: number;
  personId: number;
  skillId: number;
  mentorId: number | null;
  targetLevel: number;
  status: GoalStatus;
  dueDate: string | null;
  notes: string;
  personName?: string;
  skillName?: string;
  mentorName?: string | null;
  currentLevel?: number;
  levelUpdated?: boolean;
}

export interface MentorCandidate {
  personId: number;
  name: string;
  level: number;
  activeMentorships: number;
}

export interface TrainingSuggestion {
  skillId: number;
  skillName: string;
  experts: string[];
  learnerId: number;
  learnerName: string;
  learnerLevel: number;
  mentorId: number | null;
  mentorName: string | null;
}

export const LEVEL_LABELS: Record<number, string> = {
  1: 'Básico',
  2: 'Junior',
  3: 'Autónomo',
  4: 'Avanzado',
  5: 'Referente',
};

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  INTERESTED: 'Interesado',
  IN_PROGRESS: 'En curso',
  DONE: 'Completado',
  DISCARDED: 'Descartado',
};
