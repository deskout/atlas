import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Task, TaskFilter, TaskStatus } from '../model/task';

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

  create(task: Task): Observable<Task> {
    return this.http.post<Task>(this.url, task);
  }

  update(id: number, task: Task): Observable<Task> {
    return this.http.put<Task>(`${this.url}/${id}`, task);
  }

  setStatus(id: number, status: TaskStatus): Observable<Task> {
    return this.http.patch<Task>(`${this.url}/${id}/status`, { status });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
