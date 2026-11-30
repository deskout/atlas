import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Project } from '../model/project';

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private url = `${environment.apiBaseUrl}/projects`;

  constructor(private http: HttpClient) {}

  getAll(status: string | null = null): Observable<Project[]> {
    const params = status ? new HttpParams().set('status', status) : undefined;
    return this.http.get<Project[]>(this.url, { params });
  }

  create(project: Project): Observable<Project> {
    return this.http.post<Project>(this.url, project);
  }

  update(id: number, project: Project): Observable<Project> {
    return this.http.put<Project>(`${this.url}/${id}`, project);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
