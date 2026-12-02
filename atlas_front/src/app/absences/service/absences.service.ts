import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Absence, Availability, Holiday } from '../model/absence';

/** Ausencias, festivos y calendario de disponibilidad */
@Injectable({ providedIn: 'root' })
export class AbsencesService {
  private api = environment.apiBaseUrl;

  constructor(private http: HttpClient) {}

  getBetween(from: string, to: string): Observable<Absence[]> {
    return this.http.get<Absence[]>(`${this.api}/absences`, {
      params: new HttpParams().set('from', from).set('to', to),
    });
  }

  overlapping(personId: number, from: string, to: string, excludeId?: number): Observable<Absence[]> {
    let params = new HttpParams().set('personId', personId).set('from', from).set('to', to);
    if (excludeId) {
      params = params.set('excludeId', excludeId);
    }
    return this.http.get<Absence[]>(`${this.api}/absences/overlapping`, { params });
  }

  create(absence: Absence): Observable<Absence> {
    return this.http.post<Absence>(`${this.api}/absences`, absence);
  }

  update(id: number, absence: Absence): Observable<Absence> {
    return this.http.put<Absence>(`${this.api}/absences/${id}`, absence);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/absences/${id}`);
  }

  availability(from: string, to: string): Observable<Availability[]> {
    return this.http.get<Availability[]>(`${this.api}/calendar/availability`, {
      params: new HttpParams().set('from', from).set('to', to),
    });
  }

  workingDays(personId: number | null, from: string, to: string) {
    let params = new HttpParams().set('from', from).set('to', to);
    if (personId) {
      params = params.set('personId', personId);
    }
    return this.http.get<{ workingDays: number; holidays: number }>(
      `${this.api}/calendar/working-days`,
      { params },
    );
  }

  /** Cupo de vacaciones de una persona en un año (sin contar la ausencia excludeId) */
  vacationBalance(personId: number, year: number, excludeId?: number) {
    let params = new HttpParams().set('personId', personId).set('year', year);
    if (excludeId) {
      params = params.set('excludeId', excludeId);
    }
    return this.http.get<{ year: number; total: number; used: number; remaining: number }>(
      `${this.api}/calendar/vacation-balance`,
      { params },
    );
  }

  holidays(year: number): Observable<Holiday[]> {
    return this.http.get<Holiday[]>(`${this.api}/holidays`, {
      params: new HttpParams().set('year', year),
    });
  }

  createHoliday(holiday: Holiday): Observable<Holiday> {
    return this.http.post<Holiday>(`${this.api}/holidays`, holiday);
  }

  updateHoliday(id: number, holiday: Holiday): Observable<Holiday> {
    return this.http.put<Holiday>(`${this.api}/holidays/${id}`, holiday);
  }

  deleteHoliday(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/holidays/${id}`);
  }

  loadNational(year: number): Observable<{ added: number }> {
    return this.http.post<{ added: number }>(`${this.api}/holidays/national`, {}, {
      params: new HttpParams().set('year', year),
    });
  }
}
