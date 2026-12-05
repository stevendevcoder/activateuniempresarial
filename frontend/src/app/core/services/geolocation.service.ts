import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface ApproximateLocation {
  latitude: number;
  longitude: number;
}

export type LocationCapture =
  | { status: 'captured'; location: ApproximateLocation }
  | { status: 'denied' | 'unavailable' | 'unsupported' };

interface NativePosition {
  coords: { latitude: number; longitude: number };
}

interface NativeGeolocationPlugin {
  getCurrentPosition(options?: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }): Promise<NativePosition>;
}

/**
 * Obtiene una ubicación puntual para una pausa. El bridge queda preparado para
 * `@capacitor/geolocation`; mientras se instala el plugin nativo usa el estándar web.
 */
@Injectable({ providedIn: 'root' })
export class GeolocationService {
  private readonly nativeGeolocation = registerPlugin<NativeGeolocationPlugin>('Geolocation');

  async captureApproximate(): Promise<LocationCapture> {
    if (Capacitor.isNativePlatform()) {
      const native = await this.captureNative();
      if (native.status === 'captured' || native.status === 'denied') return native;
    }
    return this.captureWeb();
  }

  private async captureNative(): Promise<LocationCapture> {
    try {
      const position = await this.nativeGeolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 300_000,
      });
      return this.toCapture(position.coords.latitude, position.coords.longitude);
    } catch (error) {
      return this.isPermissionError(error) ? { status: 'denied' } : { status: 'unavailable' };
    }
  }

  private captureWeb(): Promise<LocationCapture> {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return Promise.resolve({ status: 'unsupported' });
    }

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(this.toCapture(position.coords.latitude, position.coords.longitude)),
        (error) => resolve(error.code === error.PERMISSION_DENIED ? { status: 'denied' } : { status: 'unavailable' }),
        { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
      );
    });
  }

  private toCapture(latitude: number, longitude: number): LocationCapture {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      return { status: 'unavailable' };
    }
    return {
      status: 'captured',
      location: {
        // Tres decimales reducen la precisión a ~110 m y evitan almacenar la posición exacta.
        latitude: Number(latitude.toFixed(3)),
        longitude: Number(longitude.toFixed(3)),
      },
    };
  }

  private isPermissionError(error: unknown): boolean {
    return String((error as { message?: string })?.message ?? error).toLowerCase().includes('permission');
  }
}
