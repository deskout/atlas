import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  LearningGoal,
  MentorCandidate,
  Skill,
  SkillLevel,
  SkillMatrix,
  TrainingSuggestion,
} from '../model/knowledge';

/** Skills, matriz de conocimiento y plan de formación */
@Injectable({ providedIn: 'root' })
export class KnowledgeService {
  private api = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  matrix(): Observable<SkillMatrix> {
    return this.http.get<SkillMatrix>(`${this.api}/skills/matrix`);
  }

  skills(): Observable<Skill[]> {
    return this.http.get<Skill[]>(`${this.api}/skills`);
  }

  createSkill(skill: Skill): Observable<Skill> {
    return this.http.post<Skill>(`${this.api}/skills`, skill);
  }

  updateSkill(id: number, skill: Skill): Observable<Skill> {
    return this.http.put<Skill>(`${this.api}/skills/${id}`, skill);
  }

  reorderSkills(ids: number[]): Observable<void> {
    return this.http.put<void>(`${this.api}/skills/order`, ids);
  }

  deleteSkill(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/skills/${id}`);
  }

  setLevel(level: SkillLevel): Observable<void> {
    return this.http.put<void>(`${this.api}/skills/levels`, level);
  }

  goals(status: string | null): Observable<LearningGoal[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<LearningGoal[]>(`${this.api}/learning-goals`, { params });
  }

  suggestions(): Observable<TrainingSuggestion[]> {
    return this.http.get<TrainingSuggestion[]>(`${this.api}/learning-goals/suggestions`);
  }

  mentors(skillId: number, excludePersonId: number | null): Observable<MentorCandidate[]> {
    let params = new HttpParams().set('skillId', skillId);
    if (excludePersonId) {
      params = params.set('excludePersonId', excludePersonId);
    }
    return this.http.get<MentorCandidate[]>(`${this.api}/learning-goals/mentors`, { params });
  }

  createGoal(goal: LearningGoal): Observable<LearningGoal> {
    return this.http.post<LearningGoal>(`${this.api}/learning-goals`, goal);
  }

  updateGoal(id: number, goal: LearningGoal): Observable<LearningGoal> {
    return this.http.put<LearningGoal>(`${this.api}/learning-goals/${id}`, goal);
  }

  deleteGoal(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/learning-goals/${id}`);
  }
}
