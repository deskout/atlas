import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Person, PersonGroup } from '../model/person';

@Injectable({ providedIn: 'root' })
export class PeopleService {
  private url = `${environment.apiBaseUrl}/people`;
  private groupsUrl = `${environment.apiBaseUrl}/people-groups`;

  constructor(private http: HttpClient) {}

  /**
   * Personas de un grupo (común o del espacio); sin grupo, las del equipo
   * (las únicas que cuentan para la lógica)
   */
  getAll(includeInactive = false, group: PersonGroup | null = null): Observable<Person[]> {
    let params = new HttpParams().set('includeInactive', includeInactive);
    if (group) {
      params = params.set('groupId', group.id!).set('common', group.common);
    }
    return this.http.get<Person[]>(this.url, { params });
  }

  getById(id: number): Observable<Person> {
    return this.http.get<Person>(`${this.url}/${id}`);
  }

  create(person: Person): Observable<Person> {
    return this.http.post<Person>(this.url, person);
  }

  /** current: la persona tal como está; data.common decide dónde queda (si cambia, se mueve) */
  update(current: Person, data: Person): Observable<Person> {
    return this.http.put<Person>(this.personUrl(current), data);
  }

  delete(person: Person): Observable<void> {
    return this.http.delete<void>(this.personUrl(person));
  }

  getGroups(): Observable<PersonGroup[]> {
    return this.http.get<PersonGroup[]>(this.groupsUrl);
  }

  createGroup(name: string, common: boolean): Observable<PersonGroup> {
    return this.http.post<PersonGroup>(this.groupsUrl, { name, common });
  }

  /** Renombra y/o mueve (common distinto del actual) el grupo con sus personas */
  updateGroup(current: PersonGroup, name: string, common: boolean): Observable<PersonGroup> {
    return this.http.put<PersonGroup>(this.groupUrl(current), { name, common });
  }

  deleteGroup(group: PersonGroup): Observable<void> {
    return this.http.delete<void>(this.groupUrl(group));
  }

  private personUrl(p: Person): string {
    return `${this.url}/${p.common ? 'common/' : ''}${p.id}`;
  }

  private groupUrl(g: PersonGroup): string {
    return `${this.groupsUrl}/${g.common ? 'common/' : ''}${g.id}`;
  }
}
