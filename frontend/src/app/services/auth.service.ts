import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { throwError } from 'rxjs';

interface SesionGuardada {
  token: string;
  expira: number; // segundos Unix
}

export const EVENTO_SESION_EXPIRADA = 'gaxiola-sesion-expirada';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly CLAVE = 'gaxiola_sesion_v2';
  private readonly API =
    typeof window !== 'undefined' && window.location.port === '4200'
      ? 'http://localhost:5001/api'
      : '/api';

  constructor(private http: HttpClient) {
    // Limpia el rastro de la versión anterior (PIN validado en el navegador)
    try {
      localStorage.removeItem('gaxiola_pin_unlocked_v1');
      sessionStorage.removeItem('gaxiola_pin_unlocked_v1');
      localStorage.removeItem('gaxiola_custom_pin_v1');
    } catch {
      /* sin acceso a storage */
    }
  }

  private leer(): SesionGuardada | null {
    const crudo = localStorage.getItem(this.CLAVE) ?? sessionStorage.getItem(this.CLAVE);
    if (!crudo) return null;
    try {
      const s = JSON.parse(crudo) as SesionGuardada;
      if (!s?.token || typeof s.expira !== 'number') return null;
      if (s.expira * 1000 <= Date.now()) {
        this.cerrarSesion();
        return null;
      }
      return s;
    } catch {
      return null;
    }
  }

  token(): string | null {
    return this.leer()?.token ?? null;
  }

  haySesion(): boolean {
    return this.leer() !== null;
  }

  login(pin: string, recordar: boolean): Observable<void> {
    return this.http
      .post<{ token: string; expira: number }>(`${this.API}/auth/login`, { pin, recordar })
      .pipe(
        tap(r => {
          const datos = JSON.stringify({ token: r.token, expira: r.expira } satisfies SesionGuardada);
          this.cerrarSesion();
          (recordar ? localStorage : sessionStorage).setItem(this.CLAVE, datos);
        }),
        map(() => void 0)
      );
  }

  cerrarSesion(): void {
    localStorage.removeItem(this.CLAVE);
    sessionStorage.removeItem(this.CLAVE);
  }

  cambiarPin(pinNuevo: string): Observable<void> {
    return this.http
      .post<void>(`${this.API}/auth/cambiar-pin`, { pinNuevo })
      .pipe(map(() => void 0));
  }
}

/** Agrega el token a cada llamada a la API y bloquea la pantalla si el servidor responde 401. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const esLogin = req.url.includes('/auth/login');
  const token = auth.token();

  const peticion =
    token && !esLogin ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(peticion).pipe(
    catchError(err => {
      if (err?.status === 401 && !esLogin) {
        auth.cerrarSesion();
        window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
      }
      return throwError(() => err);
    })
  );
};
