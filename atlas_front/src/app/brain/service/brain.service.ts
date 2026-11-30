import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BrainNode, BrainNote, SearchHit } from '../model/brain';

@Injectable({ providedIn: 'root' })
export class BrainService {
  private url = `${environment.apiBaseUrl}/brain`;

  constructor(private http: HttpClient) {}

  tree(): Observable<BrainNode[]> {
    return this.http.get<BrainNode[]>(`${this.url}/tree`);
  }

  search(q: string): Observable<SearchHit[]> {
    return this.http.get<SearchHit[]>(`${this.url}/search`, { params: { q } });
  }

  get(path: string): Observable<BrainNote> {
    return this.http.get<BrainNote>(`${this.url}/note`, { params: { path } });
  }

  save(path: string, content: string, version: number): Observable<BrainNote> {
    return this.http.put<BrainNote>(
      `${this.url}/note`,
      { content, version },
      { params: new HttpParams().set('path', path) },
    );
  }

  createNote(folder: string, name: string): Observable<BrainNote> {
    return this.http.post<BrainNote>(`${this.url}/notes`, { folder, name });
  }

  createFolder(folder: string, name: string): Observable<string> {
    return this.http
      .post<{ path: string }>(`${this.url}/folders`, { folder, name })
      .pipe(map((r) => r.path));
  }

  /** Renombra y/o mueve. Devuelve la ruta nueva. */
  move(path: string, folder: string, name: string): Observable<string> {
    return this.http
      .post<{ path: string }>(`${this.url}/move`, { path, folder, name })
      .pipe(map((r) => r.path));
  }

  deleteNote(path: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/note`, { params: { path } });
  }

  deleteFolder(path: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/folder`, { params: { path } });
  }
}
