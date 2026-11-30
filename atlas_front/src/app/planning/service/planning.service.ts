import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Plan } from '../model/plan';

@Injectable({ providedIn: 'root' })
export class PlanningService {
  constructor(private http: HttpClient) {}

  get(from: string, weeks: number): Observable<Plan> {
    return this.http.get<Plan>(`${environment.apiBaseUrl}/planning`, {
      params: new HttpParams().set('from', from).set('weeks', weeks),
    });
  }
}
