import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ToastService } from '../../@core/services/toast.service';
import { environment } from '../../../environments/environment';
import { Reminder, localIso, reminderLink } from '../model/reminder';

/** Cada cuánto se miran los recordatorios */
const TICK_MS = 30_000;

/**
 * Atlas.app (mac/Atlas.swift) pone esta marca: allí es la app la que pregunta al back y enseña las
 * notificaciones del sistema, también con la ventana cerrada. En un navegador lo hace la web.
 */
function nativeNotifications(): boolean {
  return !!(window as { atlasNotifica?: boolean }).atlasNotifica;
}

/**
 * Recordatorios: la lista (para la campana) y los avisos. Lo arranca el shell con start().
 * También guarda qué se enseña: el panel de la campana y el diálogo de un recordatorio.
 */
@Injectable({ providedIn: 'root' })
export class RemindersService {
  private url = `${environment.apiBaseUrl}/reminders`;

  reminders = signal<Reminder[]>([]);
  /** Se mueve con cada vuelta, para que la campana cuente los que van tocando */
  now = signal(Date.now());
  /** Los que ya tocan y siguen sin hacer */
  due = computed(() => {
    const now = this.now();
    return this.reminders().filter((r) => !r.done && new Date(r.remindAt).getTime() <= now);
  });

  panelOpen = signal(false);
  /** Diálogo de crear/editar; undefined = cerrado */
  editing = signal<Reminder | undefined>(undefined);

  private started = false;

  constructor(
    private http: HttpClient,
    private router: Router,
    private toasts: ToastService,
  ) {}

  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    // Atlas.app avisa por aquí al pulsar una notificación, y cuando ha avisado de alguno (para la campana)
    window.addEventListener('atlas-recordatorio', (e) => this.openById(Number((e as CustomEvent).detail)));
    window.addEventListener('atlas-recordatorios', () => this.refresh());
    this.tick();
    setInterval(() => this.tick(), TICK_MS);
  }

  refresh(): void {
    this.http.get<Reminder[]>(this.url).subscribe((list) => this.reminders.set(list));
  }

  create(item: Reminder): Observable<Reminder> {
    return this.http.post<Reminder>(this.url, item).pipe(tap(() => this.refresh()));
  }

  update(id: number, item: Reminder): Observable<Reminder> {
    return this.http.put<Reminder>(`${this.url}/${id}`, item).pipe(tap(() => this.refresh()));
  }

  /** Hecho: si se repite pasa a la siguiente vez */
  done(r: Reminder): Observable<Reminder> {
    const params = new HttpParams().set('now', localIso(new Date()));
    return this.http.post<Reminder>(`${this.url}/${r.id}/done`, null, { params }).pipe(tap(() => this.refresh()));
  }

  snooze(r: Reminder, until: Date): Observable<Reminder> {
    const params = new HttpParams().set('until', localIso(until));
    return this.http.post<Reminder>(`${this.url}/${r.id}/snooze`, null, { params }).pipe(tap(() => this.refresh()));
  }

  delete(r: Reminder): Observable<void> {
    return this.http.delete<void>(`${this.url}/${r.id}`).pipe(tap(() => this.refresh()));
  }

  /** Abre el diálogo para uno nuevo, con el enlace ya puesto si viene de una ficha */
  openNew(draft: Partial<Reminder> = {}): void {
    this.askPermission();
    this.editing.set({ text: '', remindAt: '', repeatMode: 'NONE', ...draft });
  }

  /** Lleva a lo que enlaza; si no enlaza nada, abre la campana */
  open(r: Reminder): void {
    const link = reminderLink(r);
    if (link) {
      this.panelOpen.set(false);
      this.router.navigate([link.path], { queryParams: link.queryParams });
    } else {
      this.panelOpen.set(true);
    }
  }

  /** En un navegador hace falta permiso para las notificaciones; se pide al usar los recordatorios */
  askPermission(): void {
    if (!nativeNotifications() && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  private openById(id: number): void {
    const known = this.reminders().find((r) => r.id === id);
    if (known) {
      this.open(known);
    } else {
      this.http.get<Reminder[]>(this.url).subscribe((list) => {
        this.reminders.set(list);
        const r = list.find((x) => x.id === id);
        if (r) {
          this.open(r);
        } else {
          this.panelOpen.set(true);
        }
      });
    }
  }

  private tick(): void {
    this.now.set(Date.now());
    if (nativeNotifications()) {
      this.refresh();
      return;
    }
    const params = new HttpParams().set('now', localIso(new Date()));
    this.http.post<Reminder[]>(`${this.url}/notify`, null, { params }).subscribe((fired) => {
      fired.forEach((r) => this.notify(r));
      this.refresh();
    });
  }

  /** Fuera de Atlas.app: notificación del navegador si hay permiso, y siempre un aviso dentro de Atlas */
  private notify(r: Reminder): void {
    this.toasts.info(`⏰ ${r.text}`);
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification('Recordatorio de Atlas', {
        body: r.linkLabel ? `${r.text}\n${r.linkLabel}` : r.text,
        tag: `atlas-recordatorio-${r.id}`,
      });
      n.onclick = () => {
        window.focus();
        this.open(r);
        n.close();
      };
    }
  }
}
