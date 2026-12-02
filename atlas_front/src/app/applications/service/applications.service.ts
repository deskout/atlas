import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Application } from '../model/application';

@Injectable({ providedIn: 'root' })
export class ApplicationsService {
  private url = `${environment.apiBaseUrl}/applications`;

  constructor(private http: HttpClient) {}

  getAll(): Observable<Application[]> {
    return this.http.get<Application[]>(this.url);
  }

  getById(id: number): Observable<Application> {
    return this.http.get<Application>(`${this.url}/${id}`);
  }

  create(app: Application): Observable<Application> {
    return this.http.post<Application>(this.url, app);
  }

  update(id: number, app: Application): Observable<Application> {
    return this.http.put<Application>(`${this.url}/${id}`, app);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
