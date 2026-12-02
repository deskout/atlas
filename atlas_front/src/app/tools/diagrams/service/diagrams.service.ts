import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Diagram } from '../model/diagram';

@Injectable({ providedIn: 'root' })
export class DiagramsService {
  private url = `${environment.apiBaseUrl}/diagrams`;

  constructor(private http: HttpClient) {}

  /** Sin contenido, los últimos modificados primero */
  list(): Observable<Diagram[]> {
    return this.http.get<Diagram[]>(this.url);
  }

  get(id: number): Observable<Diagram> {
    return this.http.get<Diagram>(`${this.url}/${id}`);
  }

  create(name: string): Observable<Diagram> {
    return this.http.post<Diagram>(this.url, { name });
  }

  /**
   * Sin content, solo renombra. Con updatedAt (el último que se vio), el back no guarda si ha
   * cambiado desde entonces (409).
   */
  update(id: number, name: string, content?: string, updatedAt?: string): Observable<Diagram> {
    return this.http.put<Diagram>(`${this.url}/${id}`, { name, content, updatedAt });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
