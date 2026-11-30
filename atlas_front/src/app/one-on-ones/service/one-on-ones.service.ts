import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OneOnOne, PersonOneOnOnes } from '../model/one-on-one';

@Injectable({ providedIn: 'root' })
export class OneOnOnesService {
  private url = `${environment.apiBaseUrl}/one-on-ones`;

  constructor(private http: HttpClient) {}

  status(): Observable<PersonOneOnOnes[]> {
    return this.http.get<PersonOneOnOnes[]>(`${this.url}/status`);
  }

  getByPerson(personId: number): Observable<OneOnOne[]> {
    return this.http.get<OneOnOne[]>(this.url, { params: new HttpParams().set('personId', personId) });
  }

  /** El 1:1 anterior a una fecha (null si no hay) */
  previous(personId: number, before: string, excludeId?: number): Observable<OneOnOne | null> {
    let params = new HttpParams().set('personId', personId).set('before', before);
    if (excludeId) {
      params = params.set('excludeId', excludeId);
    }
    return this.http.get<OneOnOne | null>(`${this.url}/previous`, { params });
  }

  create(item: OneOnOne): Observable<OneOnOne> {
    return this.http.post<OneOnOne>(this.url, item);
  }

  update(id: number, item: OneOnOne): Observable<OneOnOne> {
    return this.http.put<OneOnOne>(`${this.url}/${id}`, item);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
