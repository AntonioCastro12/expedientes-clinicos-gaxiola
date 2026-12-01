import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { tap, shareReplay } from 'rxjs/operators';

export interface Paciente {
  id: number;
  /** Referencia firmada que se usa en las URLs (el número consecutivo nunca sale en la dirección) */
  ref: string;
  nombreCompleto: string;
  edad?: number;
  fechaNacimiento?: string;
  telefono?: string;
  fuenteArchivo?: string;
  totalConsultas: number;
  ultimaConsulta?: string;
}

export interface Consulta {
  id: number;
  pacienteId: number;
  fechaConsulta: string;
  tensionArterial?: string;
  peso?: string;
  medicamentos?: string;
  notasClinicas?: string;
  diagnostico?: string;
  textoCompleto?: string;
  tipoRegistro?: string;
  fuenteArchivo?: string;
}

export interface PacienteDetalle {
  id: number;
  ref: string;
  nombreCompleto: string;
  edad?: number;
  fechaNacimiento?: string;
  telefono?: string;
  fuenteArchivo?: string;
  consultas: Consulta[];
}

export interface BusquedaResult {
  total: number;
  page: number;
  pageSize: number;
  pacientes: Paciente[];
}

export interface ArchivoStat {
  archivo: string;
  totalConsultas: number;
  totalPacientes: number;
}

export interface Stats {
  totalPacientes: number;
  totalConsultas: number;
  ultimaConsulta?: string;
  porArchivo?: ArchivoStat[];
}

export interface CrearConsultaPayload {
  pacienteId?: number;
  nombrePaciente: string;
  edad?: number;
  telefono?: string;
  fechaConsulta: string;
  tensionArterial?: string;
  peso?: string;
  medicamentos?: string;
  notasClinicas?: string;
  diagnostico?: string;
  textoCompleto?: string;
  tipoRegistro: string;
  fuenteArchivo: string;
}

@Injectable({ providedIn: 'root' })
export class ExpedientesService {
  private readonly API =
    typeof window !== 'undefined' && window.location.port === '4200'
      ? 'http://localhost:5001/api'
      : '/api';
  private cacheExpedientes = new Map<number, PacienteDetalle>();
  private enVuelo = new Map<number, Observable<PacienteDetalle>>();
  private cacheResumen = new Map<number, Paciente>();
  private refPorId = new Map<number, string>();
  private idPorRef = new Map<string, number>();

  constructor(private http: HttpClient) {}

  private registrarRef(id: number, ref?: string): void {
    if (!ref) return;
    this.refPorId.set(id, ref);
    this.idPorRef.set(ref, id);
  }

  /** Referencia firmada para armar URLs de un paciente conocido. */
  refDe(id: number): string | undefined {
    return this.refPorId.get(id);
  }

  idDeRef(ref: string): number | undefined {
    return this.idPorRef.get(ref);
  }

  buscar(q: string, page = 1, pageSize = 20, fuente = ''): Observable<BusquedaResult> {
    let params = new HttpParams()
      .set('q', q)
      .set('page', page.toString())
      .set('pageSize', pageSize.toString());
    if (fuente) {
      params = params.set('fuente', fuente);
    }
    return this.http.get<BusquedaResult>(`${this.API}/pacientes/buscar`, { params }).pipe(
      tap(res => {
        res.pacientes?.forEach(p => {
          this.cacheResumen.set(p.id, p);
          this.registrarRef(p.id, p.ref);
        });
      })
    );
  }

  obtenerResumenCache(id: number): Paciente | undefined {
    return this.cacheResumen.get(id);
  }

  obtenerExpedienteCache(id: number): PacienteDetalle | undefined {
    return this.cacheExpedientes.get(id);
  }

  preCargarPaciente(id: number): void {
    if (this.cacheExpedientes.has(id) || this.enVuelo.has(id)) return;
    this.getPaciente(id).subscribe({ error: () => {} });
  }

  /** Carga un expediente a partir de la referencia firmada que viene en la URL. */
  getPacientePorRef(ref: string, forzarRecarga = false): Observable<PacienteDetalle> {
    const idConocido = this.idPorRef.get(ref);
    if (idConocido !== undefined) {
      return this.getPaciente(idConocido, forzarRecarga);
    }
    return this.http.get<PacienteDetalle>(`${this.API}/pacientes/${encodeURIComponent(ref)}`).pipe(
      tap(p => {
        this.registrarRef(p.id, p.ref);
        this.cacheExpedientes.set(p.id, p);
      })
    );
  }

  getPaciente(id: number, forzarRecarga = false): Observable<PacienteDetalle> {
    if (!forzarRecarga && this.cacheExpedientes.has(id)) {
      return of(this.cacheExpedientes.get(id)!);
    }
    if (!forzarRecarga && this.enVuelo.has(id)) {
      return this.enVuelo.get(id)!;
    }
    const ref = this.refPorId.get(id);
    if (!ref) {
      return throwError(() => new Error('Referencia del paciente no disponible.'));
    }
    const req$ = this.http.get<PacienteDetalle>(`${this.API}/pacientes/${encodeURIComponent(ref)}`).pipe(
      tap(p => {
        this.registrarRef(p.id, p.ref);
        this.cacheExpedientes.set(id, p);
        this.enVuelo.delete(id);
      }),
      shareReplay(1)
    );
    this.enVuelo.set(id, req$);
    return req$;
  }

  getStats(): Observable<Stats> {
    return this.http.get<Stats>(`${this.API}/pacientes/stats`);
  }

  getRecientes(limit = 12): Observable<Paciente[]> {
    return this.http.get<Paciente[]>(`${this.API}/pacientes/recientes?limit=${limit}`).pipe(
      tap(lista => {
        lista?.forEach(p => {
          this.cacheResumen.set(p.id, p);
          this.registrarRef(p.id, p.ref);
        });
      })
    );
  }

  importarArchivo(rutaArchivo: string): Observable<any> {
    return this.http.post(`${this.API}/migracion/importar`, { rutaArchivo }).pipe(
      tap(() => this.cacheExpedientes.clear())
    );
  }

  subirArchivo(archivo: File): Observable<any> {
    const form = new FormData();
    form.append('archivo', archivo);
    return this.http.post(`${this.API}/migracion/subir`, form).pipe(
      tap(() => this.cacheExpedientes.clear())
    );
  }

  crearConsulta(payload: CrearConsultaPayload): Observable<{ id: number; pacienteId: number; ref: string; nombreCompleto: string }> {
    return this.http.post<{ id: number; pacienteId: number; ref: string; nombreCompleto: string }>(`${this.API}/consultas`, payload).pipe(
      tap(res => {
        this.registrarRef(res.pacienteId, res.ref);
        this.cacheExpedientes.delete(res.pacienteId);
      })
    );
  }

  actualizarPaciente(id: number, paciente: Partial<PacienteDetalle>): Observable<void> {
    const ref = this.refPorId.get(id);
    if (!ref) {
      return throwError(() => new Error('Referencia del paciente no disponible.'));
    }
    return this.http.put<void>(`${this.API}/pacientes/${encodeURIComponent(ref)}`, paciente).pipe(
      tap(() => {
        const cached = this.cacheExpedientes.get(id);
        if (cached) {
          Object.assign(cached, paciente);
        }
      })
    );
  }

  actualizarConsulta(id: number, consulta: Partial<Consulta>): Observable<void> {
    return this.http.put<void>(`${this.API}/consultas/${id}`, consulta).pipe(
      tap(() => this.cacheExpedientes.clear())
    );
  }

  eliminarConsulta(id: number): Observable<void> {
    return this.http.delete<void>(`${this.API}/consultas/${id}`).pipe(
      tap(() => this.cacheExpedientes.clear())
    );
  }
}
