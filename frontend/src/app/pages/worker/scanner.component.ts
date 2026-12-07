import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import jsQR from 'jsqr';

/**
 * Escáner de códigos QR con la cámara del dispositivo.
 *
 * Es la contraparte del QR que genera el backend: el trabajador escanea desde
 * el celular el código que ve en el escritorio y la rutina se abre ahí.
 *
 * Decisiones:
 *   - Se usa `jsQR` sobre el canvas en vez de `BarcodeDetector`: la API nativa
 *     no existe en Chrome de escritorio ni en Firefox, y la demo no puede
 *     depender del navegador.
 *   - `facingMode: 'environment'` pide la cámara trasera en el celular.
 *   - La cámara se apaga apenas se detecta un código (no tiene sentido seguir
 *     gastando batería) y se libera siempre al destruir el componente.
 */
@Component({
  selector: 'app-scanner',
  imports: [RouterLink],
  templateUrl: './scanner.component.html',
})
export class ScannerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('video') private videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('canvas') private canvasRef!: ElementRef<HTMLCanvasElement>;

  private readonly router = inject(Router);

  /** Flujo de la cámara; se detiene al leer un código o al salir de la pantalla. */
  private stream: MediaStream | null = null;
  /** Id del `requestAnimationFrame` en curso. */
  private frameId = 0;

  readonly scanning = signal(false);
  readonly error = signal<string | null>(null);
  readonly result = signal<string | null>(null);

  ngAfterViewInit(): void {
    // La cámara necesita el <video> ya en el DOM.
    void this.start();
  }

  ngOnDestroy(): void {
    this.stop();
  }

  private async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('Este navegador no permite acceder a la cámara.');
      return;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });

      const video = this.videoRef.nativeElement;
      video.srcObject = this.stream;
      await video.play();

      this.scanning.set(true);
      this.tick();
    } catch {
      this.error.set('No se pudo acceder a la cámara. Revisá los permisos del navegador.');
    }
  }

  /** Un cuadro por frame: dibuja el video en el canvas y busca un QR. */
  private readonly tick = (): void => {
    if (!this.scanning()) return;

    const video = this.videoRef.nativeElement;
    const canvas = this.canvasRef.nativeElement;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });

        if (code?.data) {
          this.onDetected(code.data);
          return;
        }
      }
    }

    this.frameId = requestAnimationFrame(this.tick);
  };

  /** Se apaga la cámara y, si el QR apunta a esta app, se navega directo. */
  private onDetected(text: string): void {
    this.stop();
    this.result.set(text);

    try {
      const url = new URL(text);
      if (url.origin === window.location.origin) {
        void this.router.navigateByUrl(url.pathname + url.search);
      }
    } catch {
      // No es una URL: se muestra el contenido tal cual.
    }
  }

  /** Vuelve a encender la cámara después de una lectura. */
  rescan(): void {
    if (this.scanning()) return;
    this.result.set(null);
    this.error.set(null);
    void this.start();
  }

  private stop(): void {
    this.scanning.set(false);
    cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}
