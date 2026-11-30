import { Injectable, computed, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Workspace } from '../model/workspace';

/** Espacios de trabajo. Guarda la lista para el selector de la barra lateral. */
@Injectable({ providedIn: 'root' })
export class WorkspacesService {
  private url = `${environment.apiBaseUrl}/workspaces`;

  all = signal<Workspace[]>([]);
  current = computed(() => this.all().find((w) => w.current) ?? null);

  constructor(private http: HttpClient) {}

  refresh(): void {
    this.http.get<Workspace[]>(this.url).subscribe((list) => this.all.set(list));
  }

  create(name: string): Observable<Workspace> {
    return this.http.post<Workspace>(this.url, { name }).pipe(tap(() => this.refresh()));
  }

  rename(id: number, name: string): Observable<Workspace> {
    return this.http.put<Workspace>(`${this.url}/${id}`, { name }).pipe(tap(() => this.refresh()));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`).pipe(tap(() => this.refresh()));
  }

  /** El .zip tal cual en el cuerpo (el backend lo lee en streaming) */
  import(file: File): Observable<Workspace> {
    return this.http
      .post<Workspace>(`${this.url}/import`, file, {
        headers: new HttpHeaders({ 'Content-Type': 'application/zip' }),
      })
      .pipe(tap(() => this.refresh()));
  }

  exportUrl(id: number): string {
    return `${this.url}/${id}/export`;
  }

  /**
   * Abre un espacio y recarga Atlas entero: así ninguna pantalla se queda con datos del anterior.
   */
  open(id: number): void {
    this.http.post<Workspace>(`${this.url}/${id}/open`, {}).subscribe(() => {
      window.location.assign('/panel');
    });
  }
}
