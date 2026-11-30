import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BackupFile, BackupStatus } from '../model/backup';

@Injectable({ providedIn: 'root' })
export class BackupsService {
  private url = `${environment.apiBaseUrl}/backups`;

  constructor(private http: HttpClient) {}

  status(): Observable<BackupStatus> {
    return this.http.get<BackupStatus>(this.url);
  }

  run(): Observable<BackupFile> {
    return this.http.post<BackupFile>(this.url, {});
  }
}
