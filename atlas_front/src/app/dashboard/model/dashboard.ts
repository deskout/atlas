import { Absence } from '../../absences/model/absence';
import { Skill } from '../../knowledge/model/knowledge';
import { Task } from '../../tasks/model/task';

export interface TeamMember {
  personId: number;
  name: string;
  todayStatus: string;
  availableToday: boolean;
  openCount: number;
  weeklyHours: number;
  doing: string[];
}

export interface Dashboard {
  activePeople: number;
  availableToday: number;
  tasksDoing: number;
  tasksOverdue: number;
  pendingAbsences: number;
  pendingOneOnOnes: string[];
  team: TeamMember[];
  upcomingAbsences: Absence[];
  dueTasks: Task[];
  knowledgeRisks: Skill[];
}
