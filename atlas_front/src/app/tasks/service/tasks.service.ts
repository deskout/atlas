import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChecklistItem, Task, TaskFilter, TaskNote, TaskStatus } from '../model/task';

@Injectable({ providedIn: 'root' })
export class TasksService {
  private url = `${environment.apiBaseUrl}/tasks`;

  constructor(private http: HttpClient) {}

  getAll(filter: TaskFilter = {}): Observable<Task[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, value);
      }
    }
    return this.http.get<Task[]>(this.url, { params });
  }

  getById(id: number): Observable<Task> {
    return this.http.get<Task>(`${this.url}/${id}`);
  }

  create(task: Task): Observable<Task> {
    return this.http.post<Task>(this.url, task);
  }

  update(id: number, task: Task): Observable<Task> {
    return this.http.put<Task>(`${this.url}/${id}`, task);
  }

  setStatus(id: number, status: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`${this.url}/${id}/status`, { status });
  }

  /** Asignar a una persona y, opcionalmente, cambiar el estado */
  assign(id: number, assigneeId: number, status?: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`${this.url}/${id}/assign`, { assigneeId, status });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  getChecklist(taskId: number): Observable<ChecklistItem[]> {
    return this.http.get<ChecklistItem[]>(`${this.url}/${taskId}/checklist`);
  }

  addChecklistItem(taskId: number, text: string): Observable<ChecklistItem> {
    return this.http.post<ChecklistItem>(`${this.url}/${taskId}/checklist`, { text, done: false });
  }

  updateChecklistItem(taskId: number, item: ChecklistItem): Observable<ChecklistItem> {
    return this.http.put<ChecklistItem>(`${this.url}/${taskId}/checklist/${item.id}`, item);
  }

  deleteChecklistItem(taskId: number, itemId: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${taskId}/checklist/${itemId}`);
  }

  getNotes(taskId: number): Observable<TaskNote[]> {
    return this.http.get<TaskNote[]>(`${this.url}/${taskId}/notes`);
  }

  addNote(taskId: number, body: string): Observable<TaskNote> {
    return this.http.post<TaskNote>(`${this.url}/${taskId}/notes`, { body });
  }

  updateNote(taskId: number, noteId: number, body: string): Observable<TaskNote> {
    return this.http.put<TaskNote>(`${this.url}/${taskId}/notes/${noteId}`, { body });
  }

  deleteNote(taskId: number, noteId: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${taskId}/notes/${noteId}`);
  }
}
