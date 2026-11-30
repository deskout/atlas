import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Person } from '../model/person';

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private url = `${environment.apiBaseUrl}/people`;

  constructor(private http: HttpClient) {}

  getAll(includeInactive = false): Observable<Person[]> {
    return this.http.get<Person[]>(this.url, {
      params: new HttpParams().set('includeInactive', includeInactive),
    });
  }

  create(person: Person): Observable<Person> {
    return this.http.post<Person>(this.url, person);
  }

  update(id: number, person: Person): Observable<Person> {
    return this.http.put<Person>(`${this.url}/${id}`, person);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
