import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { PortalPause, TELEMETRY_TYPE } from '../../core/api.types';
import { Exercise, Routine } from '../../core/models';
import { AuthService } from '../../core/services/auth.service';
import { GeolocationService } from '../../core/services/geolocation.service';
import { PausasService } from '../../core/services/pausas.service';
import { PortalService } from '../../core/services/portal.service';
import { FREE_PAUSE_EXERCISES, RutinasService } from '../../core/services/rutinas.service';
import { apiError } from '../../core/utils';
import { IconComponent } from '../../shared/icon.component';
import { MascotaComponent } from '../../shared/mascota.component';

type Phase = 'loading' | 'running' | 'done' | 'error';

const FREE_ROUTINE: Routine = {
  id: 0,
  name: 'Pausa libre',
  description: 'Ejercicios guiados para recargar energía',
  category: 'General',
  duration: '2 min',
  pose: 'arms-up',
  tint: '#EEF2FF',
  exercises: FREE_PAUSE_EXERCISES,
};

@Component({
  selector: 'app-player',
  imports: [FormsModule, IconComponent, MascotaComponent],
  templateUrl: './player.component.html',
  styleUrl: './player.component.scss',
})
export class PlayerComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly rutinas = inject(RutinasService);
  private readonly pausas = inject(PausasService);
  private readonly portal = inject(PortalService);
  private readonly auth = inject(AuthService);
  private readonly geolocation = inject(GeolocationService);

  private readonly routineParam = this.route.snapshot.paramMap.get('id') ?? 'libre';
  private readonly slot = this.route.snapshot.queryParamMap.get('slot');
  private readonly pausaParam = Number(this.route.snapshot.queryParamMap.get('pausaId')) || null;

  readonly phase = signal<Phase>('loading');
  readonly routine = signal<Routine>(FREE_ROUTINE);
  readonly index = signal(0);
  readonly remaining = signal(30);
  readonly videoUrl = signal<string | null>(null);
  readonly loadingVideo = signal(false);
  readonly error = signal('');
  readonly actionError = signal('');
  readonly locationNotice = signal('');
  readonly busy = signal(false);
  readonly cancelling = signal(false);
  readonly postponed = signal(0);
  cancelReason = '';

  readonly current = computed<Exercise>(() => {
    const list = this.routine().exercises;
    return list[this.index()] ?? list[0] ?? FREE_PAUSE_EXERCISES[0];
  });

  readonly maxPostponements = this.pausas.maxPostponements;

  readonly ringCircumference = 2 * Math.PI * 52;

  /** Guía por voz: narra la instrucción de cada ejercicio (Web Speech API). */
  readonly voiceOn = signal(this.readVoicePref());

  /** Piezas de confeti para la celebración al completar la pausa. */
  readonly confetti = Array.from({ length: 16 }, () => ({
    left: Math.round(Math.random() * 100),
    delay: +(Math.random() * 0.6).toFixed(2),
    duration: +(1.8 + Math.random() * 1.2).toFixed(2),
  }));

  private pausa: PortalPause | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  /** Porción del anillo del temporizador que aún queda por consumir. */
  ringOffset(): number {
    const total = this.current().seconds;
    const ratio = total ? this.remaining() / total : 0;
    return this.ringCircumference * (1 - ratio);
  }

  toggleVoice(): void {
    const on = !this.voiceOn();
    this.voiceOn.set(on);
    try {
      localStorage.setItem('activate_voice', on ? '1' : '0');
    } catch {
      /* almacenamiento no disponible */
    }
    if (on && this.phase() === 'running') this.speak(this.current().instruction);
    else this.stopSpeech();
  }

  private readVoicePref(): boolean {
    try {
      return localStorage.getItem('activate_voice') !== '0';
    } catch {
      return true;
    }
  }

  private speak(text: string): void {
    if (!this.voiceOn()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }

  private stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  ngOnInit(): void {
    this.auth.setPreference('dnd', true);
    const routineId = Number(this.routineParam);
    const routine$: Observable<Routine | null> = routineId > 0 ? this.rutinas.fetch(routineId) : of(FREE_ROUTINE);

    routine$
      .pipe(
        switchMap((routine) => {
          this.routine.set(routine ?? FREE_ROUTINE);
          return this.ensurePausa(routine && routine.id > 0 ? routine.id : null);
        }),
      )
      .subscribe({
        next: (pausa) => {
          this.pausa = pausa;
          void this.registerStartEvent(pausa);
          this.phase.set('running');
          this.startExercise();
        },
        error: (err) => {
          this.error.set(apiError(err, 'No se pudo iniciar la pausa.'));
          this.phase.set('error');
        },
      });
  }

  ngOnDestroy(): void {
    this.stopTimer();
    this.stopSpeech();
    this.releaseVideo();
    this.auth.setPreference('dnd', false);
  }

  progress(): number {
    return Math.round(((this.index() + 1) / this.routine().exercises.length) * 100);
  }

  exerciseProgress(): number {
    const total = this.current().seconds;
    return Math.round(((total - this.remaining()) / total) * 100);
  }

  clock(): string {
    const total = Math.max(0, this.remaining());
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  isLast(): boolean {
    return this.index() === this.routine().exercises.length - 1;
  }

  next(): void {
    if (this.isLast()) {
      this.finish();
      return;
    }
    this.index.update((i) => i + 1);
    this.startExercise();
  }

  prev(): void {
    if (this.index() === 0) return;
    this.index.update((i) => i - 1);
    this.startExercise();
  }

  finish(): void {
    if (this.busy()) return;
    this.stopTimer();
    this.send(TELEMETRY_TYPE.FIN, undefined, () => {
      this.releaseVideo();
      this.phase.set('done');
    });
  }

  postpone(): void {
    if (this.postponed() >= this.maxPostponements()) {
      this.actionError.set('Alcanzaste el límite de aplazamientos para esta pausa.');
      return;
    }
    this.send(TELEMETRY_TYPE.APLAZAMIENTO, undefined, () => {
      this.postponed.update((n) => n + 1);
      this.exit();
    });
  }

  confirmCancel(): void {
    const reason = this.cancelReason.trim();
    if (reason.length < 3) {
      this.actionError.set('Cuéntanos brevemente el motivo (mínimo 3 caracteres).');
      return;
    }
    this.send(TELEMETRY_TYPE.CANCELACION, reason, () => this.exit());
  }

  exit(): void {
    this.router.navigate(['/app/pausas']);
  }

  private ensurePausa(routineId: number | null): Observable<PortalPause> {
    if (this.pausaParam) {
      const existing = this.pausas.recent().find((p) => p.id === this.pausaParam);
      if (existing) return of(existing);
    }
    return this.portal
      .registerPause({
        routineId,
        scheduledAt: this.slot ?? new Date().toISOString(),
        status: 'programada',
      })
      .pipe(switchMap((res) => of(res.pausa)));
  }

  private send(type: number, reason: string | undefined, done: () => void): void {
    if (!this.pausa) return;
    this.busy.set(true);
    this.actionError.set('');
    this.portal.sendEvent({ type, idPausa: this.pausa.id, idArea: this.pausa.idArea, reason }).subscribe({
      next: () => {
        this.busy.set(false);
        this.pausas.load();
        done();
      },
      error: (err) => {
        this.busy.set(false);
        this.actionError.set(apiError(err, 'No se pudo registrar la acción.'));
        if (type === TELEMETRY_TYPE.FIN) this.startTimer();
      },
    });
  }

  private async registerStartEvent(pausa: PortalPause): Promise<void> {
    const capture = this.auth.preferences().approximateLocation
      ? await this.geolocation.captureApproximate()
      : null;
    const location = capture?.status === 'captured' ? capture.location : null;

    this.portal
      .sendEvent({
        type: TELEMETRY_TYPE.INICIO,
        idPausa: pausa.id,
        idArea: pausa.idArea,
        ...(location ?? {}),
      })
      .subscribe({
        next: () => {
          if (location) this.locationNotice.set('Ubicación aproximada registrada para esta pausa.');
        },
        // La telemetría y la ubicación nunca deben impedir que la pausa comience.
        error: () => undefined,
      });
  }

  private startExercise(): void {
    this.remaining.set(this.current().seconds);
    this.loadVideo(this.current().videoId);
    this.speak(this.current().instruction);
    this.startTimer();
  }

  private startTimer(): void {
    this.stopTimer();
    this.timer = setInterval(() => {
      if (this.remaining() <= 1) {
        this.remaining.set(0);
        this.next();
        return;
      }
      this.remaining.update((n) => n - 1);
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private loadVideo(videoId: number | null): void {
    this.releaseVideo();
    if (!videoId) return;
    this.loadingVideo.set(true);
    this.portal.getVideoBlob(videoId).subscribe({
      next: (blob) => {
        this.releaseVideo();
        this.videoUrl.set(URL.createObjectURL(blob));
        this.loadingVideo.set(false);
      },
      error: () => this.loadingVideo.set(false),
    });
  }

  private releaseVideo(): void {
    const url = this.videoUrl();
    if (url) URL.revokeObjectURL(url);
    this.videoUrl.set(null);
  }
}
