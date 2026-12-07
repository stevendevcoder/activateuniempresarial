import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { QrPayload } from '../../core/api.types';
import { Routine } from '../../core/models';
import { PortalService } from '../../core/services/portal.service';
import { RutinasService } from '../../core/services/rutinas.service';
import { formatDuration } from '../../core/utils';

import { MascotComponent } from '../../shared/mascot.component';

@Component({
  selector: 'app-rutina-detalle',
  imports: [RouterLink, MascotComponent],
  templateUrl: './rutina-detalle.component.html',
})
export class RutinaDetalleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly rutinas = inject(RutinasService);
  private readonly portal = inject(PortalService);
  readonly routine = signal<Routine | null>(null);
  readonly loading = signal(true);

  // ── QR para compartir la rutina al celular ──
  readonly qr = signal<QrPayload | null>(null);
  readonly qrLoading = signal(false);
  readonly qrError = signal<string | null>(null);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.rutinas.fetch(id).subscribe((routine) => {
      this.routine.set(routine);
      this.loading.set(false);
    });
  }

  duration(seconds: number): string {
    return formatDuration(seconds);
  }

  /** Muestra u oculta el QR. Solo pide al backend la primera vez. */
  toggleQr(): void {
    if (this.qr()) {
      this.qr.set(null);
      return;
    }

    const routine = this.routine();
    if (!routine || this.qrLoading()) return;

    this.qrLoading.set(true);
    this.qrError.set(null);
    this.portal.getRoutineQr(routine.id).subscribe({
      next: (code) => {
        this.qr.set(code);
        this.qrLoading.set(false);
      },
      error: (err) => {
        this.qrError.set(err?.error?.error ?? 'No se pudo generar el QR.');
        this.qrLoading.set(false);
      },
    });
  }
}
