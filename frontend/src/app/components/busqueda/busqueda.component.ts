import { Component, OnInit, ChangeDetectorRef, HostListener, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { RouterModule, Router, ActivatedRoute } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { of } from 'rxjs';
import { ExpedientesService, Paciente, BusquedaResult, Stats } from '../../services/expedientes.service';
import { HojaMembretadaComponent } from '../hoja-membretada/hoja-membretada.component';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

export interface ApartadoMenu {
  id: string;
  etiqueta: string;
  etiquetaCorta: string;
  filtroFuente: string;
}

@Component({
  selector: 'app-busqueda',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatIconModule,
    MatProgressSpinnerModule,
    HojaMembretadaComponent
  ],
  template: `
    <div class="workspace-layout">

      <!-- =================================================================== -->
      <!-- COLUMNA 1: SIDEBAR IZQUIERDO OSCURO                                 -->
      <!-- =================================================================== -->
      <aside class="sidebar no-print">
        <div class="sidebar-brand" (click)="irAInicio()">
          <img src="logo-docapp-badge.png" alt="Dr. Gaxiola" class="sidebar-logo" />
          <div class="sidebar-brand-text">
            <div class="sidebar-eyebrow">NEUROCIRUGÍA · IRAPUATO, GTO.</div>
            <div class="sidebar-dr-name">Dr. David Antonio<br/>Gaxiola Gaxiola</div>
          </div>
        </div>

        <div class="sidebar-section-label">VER EXPEDIENTES DE</div>

        <nav class="sidebar-nav">
          <button
            *ngFor="let ap of apartados"
            type="button"
            class="nav-item"
            [class.active]="!mostrarEditor && apartadoActivo.id === ap.id"
            (click)="seleccionarApartado(ap)">
            <span class="nav-label">{{ ap.etiquetaCorta }}</span>
            <span class="nav-count">{{ contarEnApartado(ap) > 0 ? (contarEnApartado(ap) | number) : '—' }}</span>
          </button>
        </nav>

        <div class="sidebar-footer">
          <div class="status-group">
            <span class="status-dot" [class.online]="apiDisponible" [class.offline]="!apiDisponible"></span>
            <span class="status-text">{{ apiDisponible ? 'Motor local activo' : 'Sin conexión local' }}</span>
          </div>
          <button type="button" class="pin-config-btn" (click)="abrirConfiguracionPin()" title="Bloquear pantalla o cambiar PIN">
            🔒 PIN
          </button>
        </div>
      </aside>

      <!-- =================================================================== -->
      <!-- COLUMNA 2: ÁREA CENTRAL DE EXPEDIENTES / EDITOR                     -->
      <!-- =================================================================== -->
      <main class="center-workspace">
        <!-- Encabezado Principal -->
        <header class="workspace-header no-print">
          <div class="header-titles">
            <h1 class="page-title">{{ mostrarEditor ? 'Nuevo Registro en Expediente' : 'Expedientes' }}</h1>
            <p class="page-subtitle" *ngIf="stats">
              <strong>{{ stats.totalPacientes | number }}</strong> pacientes ·
              <strong>{{ stats.totalConsultas | number }}</strong> consultas e informes
            </p>
          </div>

          <div class="header-actions">
            <input #archivoInput type="file" accept=".odt,.doc,.docx" hidden (change)="subirArchivo($event)" />
            <button class="btn-outline" type="button" (click)="archivoInput.click()" [disabled]="importando">
              <mat-icon>upload</mat-icon>
              <span>{{ importando ? 'Importando…' : 'Importar archivo' }}</span>
            </button>

            <button class="btn-outline" type="button" (click)="abrirHojaMembretadaSola()">
              <mat-icon>description</mat-icon>
              <span>Hoja membretada</span>
            </button>

            <button class="btn-primary-teal" type="button" (click)="abrirEditorConApartado()">
              <mat-icon>{{ mostrarEditor ? 'arrow_back' : 'add' }}</mat-icon>
              <span>{{ mostrarEditor ? 'Volver a la lista' : 'Nuevo paciente' }}</span>
            </button>
          </div>
        </header>

        <!-- Alertas -->
        <div class="alert-box error no-print" *ngIf="!apiDisponible" role="alert">
          <mat-icon>error_outline</mat-icon>
          <div class="alert-msg">
            <strong>No hay conexión con el servidor local (puerto 5001).</strong>
            Asegúrate de que el API esté activo en Visual Studio o con <code>INICIAR-SISTEMA.bat</code>.
          </div>
          <button type="button" class="btn-retry" (click)="cargarDatosIniciales()">Reintentar</button>
        </div>

        <div
          class="alert-box no-print"
          [class.error]="importacionEsError"
          [class.success]="!importacionEsError"
          *ngIf="mensajeImportacion"
          role="status">
          <mat-icon>{{ importacionEsError ? 'error_outline' : 'check_circle' }}</mat-icon>
          <div class="alert-msg">{{ mensajeImportacion }}</div>
          <button type="button" class="btn-close-alert" (click)="mensajeImportacion = ''">×</button>
        </div>

        <!-- MODO EDITOR (NUEVO PACIENTE / HOJA MEMBRETADA) -->
        <section *ngIf="mostrarEditor">
          <app-hoja-membretada
            [fuenteInicial]="fuenteParaEditor"
            [tipoInicial]="tipoInicialEditor"
            [mostrarCerrar]="true"
            (guardado)="alGuardarEnEditor($event)"
            (cerrar)="mostrarEditor = false">
          </app-hoja-membretada>
        </section>

        <!-- MODO LISTA DE EXPEDIENTES -->
        <ng-container *ngIf="!mostrarEditor">
          <!-- Barra de Búsqueda -->
          <section class="search-section">
            <div class="search-bar" [class.focused]="searchFocused">
              <mat-icon class="search-icon">search</mat-icon>
              <input
                #searchInput
                type="text"
                class="search-input"
                [formControl]="searchCtrl"
                (focus)="searchFocused = true"
                (blur)="searchFocused = false"
                [placeholder]="'Buscar por nombre o teléfono en ' + apartadoActivo.etiqueta.toLowerCase() + '...'"
                autocomplete="off"
              />
              <span class="latency-pill" *ngIf="tiempoBusquedaMs !== null && resultado">
                {{ tiempoBusquedaMs }} ms
              </span>
              <button
                *ngIf="searchCtrl.value"
                type="button"
                class="clear-search-btn"
                (click)="limpiarBusqueda()">
                <mat-icon>close</mat-icon>
              </button>
              <kbd class="kbd-shortcut" *ngIf="!searchCtrl.value">/</kbd>
            </div>

            <!-- Filtros y Búsquedas frecuentes -->
            <div class="filters-row">
              <button type="button" class="filter-dropdown" (click)="ciclarCopia()">
                <span>Copia: {{ apartadoActivo.id === 'todos' ? 'todas' : apartadoActivo.id }}</span>
                <mat-icon>arrow_drop_down</mat-icon>
              </button>

              <button type="button" class="filter-dropdown" [class.active]="filtroEdad !== 'todas'" (click)="ciclarFiltroEdad()">
                <span>Edad{{ filtroEdad === 'todas' ? '' : ': ' + filtroEdad }}</span>
                <mat-icon>arrow_drop_down</mat-icon>
              </button>

              <button type="button" class="filter-dropdown" (click)="ciclarOrden()">
                <span>{{ etiquetaOrden }}</span>
                <mat-icon>arrow_drop_down</mat-icon>
              </button>

              <span class="frequent-label">Búsquedas frecuentes:</span>
              <button type="button" class="freq-chip" (click)="buscarRapido('Ma. Guadalupe')">Ma. Guadalupe</button>
              <button type="button" class="freq-chip" (click)="buscarRapido('Sandra Paola')">Sandra Paola</button>
              <button type="button" class="freq-chip" (click)="buscarRapido('Hernández')">Hernández</button>
              <button type="button" class="freq-chip" (click)="buscarRapido('González')">González</button>
            </div>
          </section>

          <!-- Spinner -->
          <div class="loading-box" *ngIf="loading">
            <mat-spinner diameter="32"></mat-spinner>
            <span>Consultando expedientes…</span>
          </div>

          <!-- Tabla Principal de Pacientes -->
          <section class="table-card" *ngIf="!loading">
            <!-- Encabezado de columnas -->
            <div class="table-head">
              <div class="col-paciente">PACIENTE</div>
              <div class="col-edad">EDAD</div>
              <div class="col-copia">COPIA</div>
              <div class="col-ultima">ÚLTIMA CONSULTA</div>
              <div class="col-registros">REGISTROS</div>
              <div class="col-arrow"></div>
            </div>

            <!-- Estado vacío -->
            <div class="empty-table" *ngIf="listaVisible.length === 0">
              <mat-icon>person_search</mat-icon>
              <h3>No se encontraron pacientes</h3>
              <p>Intenta con otro nombre, teléfono o cambia el filtro de copia.</p>
            </div>

            <!-- GRUPO 1: Fechas futuras por revisar (si existen en la vista actual) -->
            <ng-container *ngIf="pacientesFechasFuturas.length > 0">
              <div class="warning-callout">
                <mat-icon>warning_amber</mat-icon>
                <span><strong>Fechas por revisar.</strong> Estas consultas tienen una fecha posterior a hoy.</span>
              </div>

              <div
                *ngFor="let p of pacientesFechasFuturas; trackBy: trackByPacienteId"
                class="table-row"
                [class.selected]="pacienteSeleccionado?.id === p.id"
                (mouseenter)="preCargar(p.id)"
                (click)="seleccionarPaciente(p)"
                (dblclick)="verExpediente(p.id)">
                <div class="col-paciente">
                  <div class="avatar-mint">{{ obtenerIniciales(p.nombreCompleto) }}</div>
                  <span class="pac-name" [title]="p.nombreCompleto">{{ p.nombreCompleto }}</span>
                </div>
                <div class="col-edad">{{ p.edad ? p.edad + ' años' : '—' }}</div>
                <div class="col-copia">
                  <span class="copia-pill">{{ formatearCopiaCorta(p.fuenteArchivo) }}</span>
                </div>
                <div class="col-ultima">{{ p.ultimaConsulta ? (p.ultimaConsulta | date:'dd/MM/yyyy') : '—' }}</div>
                <div class="col-registros">{{ p.totalConsultas }}</div>
                <div class="col-arrow"><mat-icon>chevron_right</mat-icon></div>
              </div>
            </ng-container>

            <!-- Etiqueta separadora -->
            <div class="group-divider" *ngIf="pacientesFechasNormales.length > 0 && pacientesFechasFuturas.length > 0">
              {{ resultado ? 'EXPEDIENTES ENCONTRADOS' : 'ESTA SEMANA' }}
            </div>

            <!-- GRUPO 2: Pacientes con fechas normales -->
            <div
              *ngFor="let p of pacientesFechasNormales; trackBy: trackByPacienteId"
              class="table-row"
              [class.selected]="pacienteSeleccionado?.id === p.id"
              (mouseenter)="preCargar(p.id)"
              (click)="seleccionarPaciente(p)"
              (dblclick)="verExpediente(p.id)">
              <div class="col-paciente">
                <div class="avatar-mint">{{ obtenerIniciales(p.nombreCompleto) }}</div>
                <span class="pac-name" [title]="p.nombreCompleto">{{ p.nombreCompleto }}</span>
              </div>
              <div class="col-edad">{{ p.edad ? p.edad + ' años' : '—' }}</div>
              <div class="col-copia">
                <span class="copia-pill">{{ formatearCopiaCorta(p.fuenteArchivo) }}</span>
              </div>
              <div class="col-ultima">{{ p.ultimaConsulta ? (p.ultimaConsulta | date:'dd/MM/yyyy') : '—' }}</div>
              <div class="col-registros">{{ p.totalConsultas }}</div>
              <div class="col-arrow"><mat-icon>chevron_right</mat-icon></div>
            </div>

            <!-- Pie de paginación (en Todas las copias y en cada copia individual) -->
            <div class="table-footer" *ngIf="totalPacientesPaginacion > pageSize">
              <span class="footer-info">
                Mostrando página <strong>{{ page }}</strong> de <strong>{{ totalPaginas }}</strong>
                ({{ totalPacientesPaginacion | number }} pacientes)
              </span>
              <div class="footer-btns">
                <button type="button" class="page-btn" [disabled]="page <= 1" (click)="cambiarPagina(page - 1)">
                  ← Anterior
                </button>
                <button
                  *ngFor="let num of paginasVisibles"
                  type="button"
                  class="page-num-btn"
                  [class.active]="num === page"
                  (click)="cambiarPagina(num)">
                  {{ num }}
                </button>
                <button type="button" class="page-btn" [disabled]="page >= totalPaginas" (click)="cambiarPagina(page + 1)">
                  Siguiente →
                </button>
              </div>
            </div>
          </section>
        </ng-container>
      </main>

      <!-- =================================================================== -->
      <!-- COLUMNA 3: PANEL DERECHO "VISTA RÁPIDA"                             -->
      <!-- =================================================================== -->
      <aside class="quick-view-panel no-print" *ngIf="!mostrarEditor && pacienteSeleccionado as sel">
        <div class="qv-eyebrow">VISTA RÁPIDA</div>

        <div class="qv-profile">
          <div class="qv-avatar">{{ obtenerIniciales(sel.nombreCompleto) }}</div>
          <div class="qv-profile-text">
            <h2 class="qv-name">{{ sel.nombreCompleto }}</h2>
            <div class="qv-age">{{ sel.edad ? sel.edad + ' años' : 'Edad no registrada' }}</div>
          </div>
        </div>

        <div class="qv-details">
          <div class="qv-row">
            <span class="qv-label">Última consulta</span>
            <strong class="qv-value">{{ sel.ultimaConsulta ? (sel.ultimaConsulta | date:'dd/MM/yyyy') : '—' }}</strong>
          </div>
          <div class="qv-row">
            <span class="qv-label">Registros</span>
            <strong class="qv-value">{{ sel.totalConsultas }}</strong>
          </div>
          <div class="qv-row">
            <span class="qv-label">Copia</span>
            <strong class="qv-value">{{ limpiarNombreArchivo(sel.fuenteArchivo) || 'formato carta copia' }}</strong>
          </div>
          <div class="qv-row" *ngIf="sel.telefono">
            <span class="qv-label">Teléfono</span>
            <strong class="qv-value">{{ sel.telefono }}</strong>
          </div>
        </div>

        <div class="qv-actions">
          <button type="button" class="qv-btn-primary" (click)="verExpediente(sel.id)">
            Abrir expediente
          </button>
          <button type="button" class="qv-btn-secondary" (click)="abrirConAccion(sel.id, 'consulta')">
            Nueva consulta
          </button>
          <button type="button" class="qv-btn-secondary" (click)="abrirConAccion(sel.id, 'informe')">
            Nuevo informe
          </button>
        </div>
      </aside>

    </div>
  `,
  styles: [`
    /* Layout general de 3 columnas estilo clínico moderno */
    .workspace-layout {
      display: grid;
      grid-template-columns: 230px minmax(0, 1fr) 290px;
      min-height: 100vh;
      width: 100%;
      max-width: 100vw;
      overflow-x: hidden;
      background: #f8fafc;
      color: #0f172a;
    }

    /* ==================== COLUMNA 1: SIDEBAR IZQUIERDO ==================== */
    .sidebar {
      background: #0d1726;
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      padding: 20px 14px;
      position: sticky;
      top: 0;
      height: 100vh;
      min-width: 0;
      max-width: 100%;
      border-right: 1px solid #1e293b;
      user-select: none;
    }
    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 4px 6px 20px;
      cursor: pointer;
    }
    .sidebar-logo {
      width: 38px;
      height: 38px;
      border-radius: 10px;
      object-fit: cover;
      flex-shrink: 0;
    }
    .sidebar-eyebrow {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #94a3b8;
      line-height: 1.2;
      margin-bottom: 3px;
    }
    .sidebar-dr-name {
      font-size: 13.5px;
      font-weight: 700;
      color: #ffffff;
      line-height: 1.25;
    }

    .sidebar-section-label {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #64748b;
      padding: 8px 10px;
      margin-top: 4px;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }
    .nav-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: none;
      background: transparent;
      color: #94a3b8;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s ease;
      text-align: left;
    }
    .nav-item:hover:not(.active) {
      background: rgba(255, 255, 255, 0.06);
      color: #f8fafc;
    }
    .nav-item.active {
      background: #ffffff;
      color: #0f172a;
      font-weight: 700;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
    }
    .nav-count {
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      color: #64748b;
    }
    .nav-item.active .nav-count {
      color: #475569;
      font-weight: 600;
    }

    .sidebar-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 10px 4px;
      border-top: 1px solid rgba(255, 255, 255, 0.07);
      font-size: 12px;
      color: #94a3b8;
    }
    .status-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .pin-config-btn {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: #cbd5e1;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 6px;
      cursor: pointer;
    }
    .pin-config-btn:hover {
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #64748b;
    }
    .status-dot.online {
      background: #10b981;
      box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.2);
    }
    .status-dot.offline {
      background: #ef4444;
    }

    /* ==================== COLUMNA 2: ÁREA CENTRAL ==================== */
    .center-workspace {
      padding: 28px 32px 56px;
      min-width: 0;
      max-width: 960px;
      width: 100%;
      margin: 0 auto;
    }

    .workspace-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 20px;
    }
    .page-title {
      margin: 0;
      font-size: 26px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
    }
    .page-subtitle {
      margin: 4px 0 0;
      font-size: 13.5px;
      color: #64748b;
    }
    .page-subtitle strong {
      color: #0f172a;
      font-weight: 700;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .btn-outline {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 9px 15px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .btn-outline:hover:not(:disabled) {
      background: #f1f5f9;
      border-color: #94a3b8;
    }
    .btn-outline mat-icon {
      font-size: 17px;
      width: 17px;
      height: 17px;
    }

    .btn-primary-teal {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #11695b;
      border: 1px solid #11695b;
      color: #ffffff;
      padding: 9px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.14s;
    }
    .btn-primary-teal:hover {
      background: #0d5449;
    }
    .btn-primary-teal mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    /* Alertas */
    .alert-box {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 16px;
      border-radius: 10px;
      margin-bottom: 16px;
      font-size: 13.5px;
    }
    .alert-box.error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
    }
    .alert-box.success {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
    }
    .alert-msg { flex: 1; }
    .btn-retry {
      background: #dc2626;
      color: #fff;
      border: none;
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-close-alert {
      background: transparent;
      border: none;
      font-size: 18px;
      cursor: pointer;
      color: inherit;
    }

    /* Buscador y filtros */
    .search-section {
      margin-bottom: 18px;
    }
    .search-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 10px 14px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03);
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .search-bar.focused {
      border-color: #11695b;
      box-shadow: 0 0 0 3px rgba(17, 105, 91, 0.12);
    }
    .search-icon {
      color: #11695b;
      font-size: 20px;
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
    .search-input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: 14.5px;
      color: #0f172a;
    }
    .search-input::placeholder {
      color: #94a3b8;
    }
    .latency-pill {
      font-size: 11px;
      font-weight: 600;
      color: #0f766e;
      background: #ccfbf1;
      padding: 2px 8px;
      border-radius: 999px;
      font-variant-numeric: tabular-nums;
    }
    .clear-search-btn {
      background: #f1f5f9;
      border: none;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #64748b;
    }
    .clear-search-btn mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
    }
    .kbd-shortcut {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 2px 7px;
      font-size: 11.5px;
      color: #94a3b8;
      font-family: monospace;
    }

    .filters-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    .filter-dropdown {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      color: #334155;
      padding: 5px 10px 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .filter-dropdown:hover, .filter-dropdown.active {
      border-color: #11695b;
      color: #11695b;
      background: #f0fdf9;
    }
    .filter-dropdown mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #64748b;
    }
    .frequent-label {
      font-size: 12px;
      color: #64748b;
      margin-left: 4px;
    }
    .freq-chip {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      color: #334155;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s;
    }
    .freq-chip:hover {
      background: #f0fdf9;
      border-color: #99f6e4;
      color: #0f766e;
    }

    .loading-box {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 40px;
      color: #64748b;
      font-size: 14px;
    }

    /* Tabla de Pacientes */
    .table-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 8px 10px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.03);
      min-width: 0;
      max-width: 100%;
    }
    .table-head {
      display: grid;
      grid-template-columns: minmax(140px, 2.2fr) minmax(56px, 0.7fr) minmax(78px, 0.9fr) minmax(92px, 1fr) minmax(64px, 0.7fr) 24px;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #64748b;
      border-bottom: 1px solid #f1f5f9;
    }

    .warning-callout {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #fffbeb;
      color: #92400e;
      padding: 9px 14px;
      border-radius: 8px;
      margin: 8px 4px;
      font-size: 12.5px;
    }
    .warning-callout mat-icon {
      font-size: 17px;
      width: 17px;
      height: 17px;
      color: #d97706;
      flex-shrink: 0;
    }

    .group-divider {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #64748b;
      padding: 14px 12px 6px;
    }

    .table-row {
      display: grid;
      grid-template-columns: minmax(140px, 2.2fr) minmax(56px, 0.7fr) minmax(78px, 0.9fr) minmax(92px, 1fr) minmax(64px, 0.7fr) 24px;
      align-items: center;
      gap: 8px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1.5px solid transparent;
      cursor: pointer;
      transition: background 0.12s, border-color 0.12s;
      font-size: 13.5px;
      min-width: 0;
    }
    .table-row:hover {
      background: #f8fafc;
    }
    .table-row.selected {
      background: #f0fdf9;
      border-color: #11695b;
    }

    .col-paciente {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .avatar-mint {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #d1fae5;
      color: #0f766e;
      font-size: 11.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .pac-name {
      font-weight: 600;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .col-edad {
      color: #475569;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }
    .copia-pill {
      display: inline-block;
      background: #f1f5f9;
      color: #334155;
      font-size: 11.5px;
      font-weight: 600;
      padding: 3px 9px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .col-ultima {
      color: #475569;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
    }
    .col-registros {
      color: #475569;
      font-size: 13px;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }
    .col-arrow {
      color: #94a3b8;
      display: flex;
      justify-content: flex-end;
    }
    .col-arrow mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .empty-table {
      padding: 48px 20px;
      text-align: center;
      color: #64748b;
    }
    .empty-table mat-icon {
      font-size: 42px;
      width: 42px;
      height: 42px;
      color: #94a3b8;
      margin-bottom: 8px;
    }
    .empty-table h3 {
      margin: 0 0 4px;
      color: #0f172a;
      font-size: 16px;
    }
    .empty-table p {
      margin: 0;
      font-size: 13px;
    }

    .table-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 12px 12px 6px;
      margin-top: 6px;
      border-top: 1px solid #f1f5f9;
      font-size: 12.5px;
      color: #64748b;
    }
    .footer-btns {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .page-btn {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 5px 12px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .page-btn:hover:not(:disabled) {
      background: #f8fafc;
      border-color: #94a3b8;
    }
    .page-btn:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .page-num-btn {
      min-width: 30px;
      height: 29px;
      padding: 0 8px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #334155;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
      font-variant-numeric: tabular-nums;
    }
    .page-num-btn:hover:not(.active) {
      background: #f1f5f9;
      border-color: #cbd5e1;
    }
    .page-num-btn.active {
      background: #11695b;
      border-color: #11695b;
      color: #ffffff;
      font-weight: 700;
    }

    /* ==================== COLUMNA 3: PANEL DERECHO VISTA RÁPIDA ==================== */
    .quick-view-panel {
      background: #ffffff;
      border-left: 1px solid #e2e8f0;
      padding: 28px 22px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
    }
    .qv-eyebrow {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-bottom: 18px;
    }
    .qv-profile {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 24px;
    }
    .qv-avatar {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      background: #d1fae5;
      color: #0f766e;
      font-size: 17px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .qv-name {
      margin: 0 0 4px;
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.25;
    }
    .qv-age {
      font-size: 13px;
      color: #64748b;
    }

    .qv-details {
      display: flex;
      flex-direction: column;
      border-top: 1px solid #f1f5f9;
      margin-bottom: 24px;
    }
    .qv-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 0;
      border-bottom: 1px solid #f1f5f9;
      font-size: 13px;
    }
    .qv-label {
      color: #64748b;
    }
    .qv-value {
      color: #0f172a;
      font-weight: 700;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }

    .qv-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .qv-btn-primary {
      width: 100%;
      background: #11695b;
      color: #ffffff;
      border: 1px solid #11695b;
      padding: 11px 16px;
      border-radius: 10px;
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.14s;
    }
    .qv-btn-primary:hover {
      background: #0d5449;
    }
    .qv-btn-secondary {
      width: 100%;
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
    }
    .qv-btn-secondary:hover {
      background: #f8fafc;
      border-color: #cbd5e1;
    }

    /* ==================== RESPONSIVO (LAPTOP, TABLET Y MÓVIL) ==================== */
    @media (max-width: 1260px) {
      .workspace-layout {
        grid-template-columns: 200px minmax(0, 1fr) 250px;
      }
      .center-workspace {
        padding: 22px 18px 48px;
      }
      .quick-view-panel {
        padding: 22px 16px;
      }
    }

    @media (max-width: 1024px) {
      .workspace-layout {
        grid-template-columns: 185px minmax(0, 1fr);
      }
      .quick-view-panel {
        display: none;
      }
    }

    @media (max-width: 820px) {
      .workspace-layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .sidebar {
        position: sticky;
        top: 0;
        z-index: 25;
        height: auto;
        width: 100%;
        min-width: 0;
        max-width: 100vw;
        padding: 10px 12px;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
      }
      .sidebar-brand {
        padding: 2px 4px 10px;
        margin-bottom: 0;
      }
      .sidebar-dr-name br {
        display: none;
      }
      .sidebar-section-label,
      .sidebar-footer {
        display: none;
      }
      .sidebar-nav {
        flex-direction: row;
        width: 100%;
        max-width: 100%;
        overflow-x: auto;
        padding-bottom: 2px;
        gap: 6px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .sidebar-nav::-webkit-scrollbar {
        display: none;
      }
      .nav-item {
        width: auto;
        white-space: nowrap;
        gap: 6px;
        padding: 6px 11px;
        font-size: 12px;
        flex-shrink: 0;
      }

      .center-workspace {
        padding: 14px 10px 44px;
        width: 100%;
        min-width: 0;
        max-width: 100vw;
      }
      .workspace-header {
        gap: 10px;
        margin-bottom: 12px;
      }
      .page-title {
        font-size: 21px;
      }
      .header-actions {
        width: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .btn-outline,
      .btn-primary-teal {
        justify-content: center;
        width: 100%;
        padding: 9px 10px;
        font-size: 12px;
      }
      .btn-primary-teal {
        grid-column: 1 / -1;
      }

      .search-section {
        width: 100%;
        min-width: 0;
        max-width: 100%;
      }
      .kbd-shortcut {
        display: none;
      }
      .filters-row {
        width: 100%;
        max-width: 100%;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .filters-row::-webkit-scrollbar {
        display: none;
      }
      .filter-dropdown,
      .freq-chip,
      .frequent-label {
        flex-shrink: 0;
        white-space: nowrap;
      }

      .table-card {
        padding: 6px;
      }
      .table-head {
        display: none;
      }
      .table-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px 8px;
        padding: 11px 8px;
        border-bottom: 1px solid #f1f5f9;
        border-radius: 10px;
      }
      .col-paciente {
        flex: 1 1 100%;
        margin-bottom: 2px;
      }
      .pac-name {
        white-space: normal;
        line-height: 1.3;
        font-size: 14px;
      }
      .col-edad {
        padding-left: 42px;
        font-size: 12px;
      }
      .col-copia,
      .col-ultima {
        font-size: 12px;
      }
      .col-registros {
        font-size: 12px;
        margin-left: auto;
      }
      .col-registros::after {
        content: ' reg.';
      }
      .col-arrow {
        display: flex;
      }

      .table-footer {
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 10px;
        padding: 12px 6px 8px;
      }
      .footer-info {
        font-size: 12px;
      }
      .footer-btns {
        width: 100%;
        justify-content: center;
        gap: 4px;
      }
      .page-btn {
        padding: 6px 10px;
        font-size: 11.5px;
      }
      .page-num-btn {
        min-width: 28px;
        height: 28px;
        padding: 0 6px;
        font-size: 11.5px;
      }
    }

    @media (max-width: 420px) {
      .header-actions {
        grid-template-columns: 1fr;
      }
      .page-num-btn {
        min-width: 26px;
        height: 26px;
        padding: 0 5px;
        font-size: 11px;
      }
      .page-btn {
        padding: 5px 8px;
        font-size: 11px;
      }
    }

    @media print {
      .no-print {
        display: none !important;
      }
      .workspace-layout,
      .center-workspace {
        display: block !important;
        background: #ffffff !important;
        padding: 0 !important;
        margin: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
      }
    }
  `]
})
export class BusquedaComponent implements OnInit {
  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  apartados: ApartadoMenu[] = [
    { id: 'todos', etiqueta: 'Todas las copias', etiquetaCorta: 'Todas las copias', filtroFuente: '' },
    { id: '3.5', etiqueta: 'formato carta copia 3.5', etiquetaCorta: 'Copia 3.5', filtroFuente: '3.5' },
    { id: '4.0', etiqueta: 'formato carta copia 4.0', etiquetaCorta: 'Copia 4.0', filtroFuente: '4.0' },
    { id: '4.5', etiqueta: 'formato carta copia 4.5', etiquetaCorta: 'Copia 4.5', filtroFuente: '4.5' },
    { id: '5.0', etiqueta: 'formato carta copia 5.0', etiquetaCorta: 'Copia 5.0', filtroFuente: '5.0' },
    { id: 'informes', etiqueta: 'informes médicos 2', etiquetaCorta: 'Informes médicos 2', filtroFuente: 'informes' }
  ];

  apartadoActivo: ApartadoMenu = this.apartados[0];
  mostrarEditor = false;
  fuenteParaEditor = 'formato carta copia 5.0.docx';
  tipoInicialEditor?: 'Consulta' | 'Informe Médico' | 'Solo Membrete';

  searchCtrl = new FormControl('');
  resultado: BusquedaResult | null = null;
  recientes: Paciente[] = [];
  pacienteSeleccionado: Paciente | null = null;

  filtroEdad: 'todas' | '< 40' | '40-65' | '> 65' = 'todas';
  ordenActual: 'recientes' | 'nombre' | 'registros' = 'recientes';

  loading = false;
  stats: Stats | null = null;
  importando = false;
  importacionEsError = false;
  mensajeImportacion = '';
  apiDisponible = true;
  searchFocused = false;
  tiempoBusquedaMs: number | null = null;
  page = 1;
  pageSize = 25;

  constructor(
    private svc: ExpedientesService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (event.key === '/' && !this.searchFocused && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      event.preventDefault();
      this.searchInputRef?.nativeElement.focus();
    }
  }

  get totalPacientesPaginacion(): number {
    if (this.resultado) return this.resultado.total;
    return this.stats?.totalPacientes ?? 3620;
  }

  get totalPaginas(): number {
    const total = this.totalPacientesPaginacion;
    return Math.max(1, Math.ceil(total / this.pageSize));
  }

  get paginasVisibles(): number[] {
    const total = this.totalPaginas;
    const actual = this.page;
    const inicio = Math.max(1, actual - 2);
    const fin = Math.min(total, inicio + 4);
    const inicioAjustado = Math.max(1, fin - 4);
    const nums: number[] = [];
    for (let i = inicioAjustado; i <= fin; i++) {
      nums.push(i);
    }
    return nums;
  }

  get etiquetaOrden(): string {
    if (this.ordenActual === 'nombre') return 'Nombre A–Z';
    if (this.ordenActual === 'registros') return 'Más registros';
    return 'Última consulta';
  }

  get listaVisible(): Paciente[] {
    const base = this.resultado ? this.resultado.pacientes : this.recientes;
    const filtrada = base.filter(p => {
      if (this.filtroEdad === 'todas') return true;
      if (!p.edad) return false;
      if (this.filtroEdad === '< 40') return p.edad < 40;
      if (this.filtroEdad === '40-65') return p.edad >= 40 && p.edad <= 65;
      return p.edad > 65;
    });

    const copia = [...filtrada];
    if (this.ordenActual === 'nombre') {
      copia.sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'));
    } else if (this.ordenActual === 'registros') {
      copia.sort((a, b) => b.totalConsultas - a.totalConsultas);
    } else {
      copia.sort((a, b) => {
        const fa = a.ultimaConsulta ? new Date(a.ultimaConsulta).getTime() : 0;
        const fb = b.ultimaConsulta ? new Date(b.ultimaConsulta).getTime() : 0;
        return fb - fa;
      });
    }
    return copia;
  }

  get pacientesFechasFuturas(): Paciente[] {
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    return this.listaVisible.filter(p => p.ultimaConsulta && new Date(p.ultimaConsulta) > hoy);
  }

  get pacientesFechasNormales(): Paciente[] {
    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);
    return this.listaVisible.filter(p => !p.ultimaConsulta || new Date(p.ultimaConsulta) <= hoy);
  }

  ngOnInit() {
    this.route.queryParamMap.subscribe(params => {
      const copiaParam = params.get('copia');
      if (copiaParam) {
        const encontrado = this.apartados.find(a => a.id === copiaParam);
        if (encontrado) {
          this.seleccionarApartado(encontrado);
        }
      }
    });

    this.cargarDatosIniciales();

    this.searchCtrl.valueChanges.pipe(
      debounceTime(120),
      distinctUntilChanged(),
      tap(() => { this.page = 1; }),
      switchMap(q => {
        const term = (q ?? '').trim();
        const fuente = this.apartadoActivo.filtroFuente;
        if (term.length < 2 && !fuente) {
          this.resultado = null;
          this.tiempoBusquedaMs = null;
          this.asegurarSeleccion();
          this.cdr.detectChanges();
          return of(null);
        }
        this.loading = true;
        this.cdr.detectChanges();
        const inicio = performance.now();
        return this.svc.buscar(term, this.page, this.pageSize, fuente).pipe(
          tap(() => {
            this.tiempoBusquedaMs = Math.max(1, Math.round(performance.now() - inicio));
          }),
          catchError(() => {
            this.apiDisponible = false;
            return of(null);
          })
        );
      })
    ).subscribe(res => {
      this.loading = false;
      this.resultado = res;
      if (res) {
        this.apiDisponible = true;
        this.asegurarSeleccion();
      }
      this.cdr.detectChanges();
    });
  }

  cargarDatosIniciales() {
    this.svc.getStats().subscribe({
      next: s => {
        this.stats = s;
        this.apiDisponible = true;
        this.sincronizarApartadosDinamicos();
        this.cdr.detectChanges();
      },
      error: () => { this.apiDisponible = false; this.cdr.detectChanges(); }
    });
    this.svc.getRecientes(this.pageSize).subscribe({
      next: r => {
        this.recientes = r;
        this.asegurarSeleccion();
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  private sincronizarApartadosDinamicos() {
    if (!this.stats?.porArchivo || this.stats.porArchivo.length === 0) return;
    const nuevos: ApartadoMenu[] = [
      { id: 'todos', etiqueta: 'Todas las copias', etiquetaCorta: 'Todas las copias', filtroFuente: '' }
    ];

    for (const item of this.stats.porArchivo) {
      const clave = (item.archivo || '').trim();
      if (!clave) continue;
      if (clave.toLowerCase() === 'informes') {
        nuevos.push({
          id: 'informes',
          etiqueta: 'informes médicos 2',
          etiquetaCorta: 'Informes médicos 2',
          filtroFuente: 'informes'
        });
      } else if (/^\d+(?:\.\d+)?$/.test(clave)) {
        nuevos.push({
          id: clave,
          etiqueta: `formato carta copia ${clave}`,
          etiquetaCorta: `Copia ${clave}`,
          filtroFuente: clave
        });
      } else {
        nuevos.push({
          id: clave.toLowerCase(),
          etiqueta: clave,
          etiquetaCorta: clave.length > 20 ? clave.slice(0, 18) + '…' : clave,
          filtroFuente: clave
        });
      }
    }

    this.apartados = nuevos;
    const activoActual = this.apartados.find(a => a.id === this.apartadoActivo.id);
    this.apartadoActivo = activoActual || this.apartados[0];
  }

  private asegurarSeleccion() {
    const lista = this.listaVisible;
    if (lista.length === 0) {
      this.pacienteSeleccionado = null;
      return;
    }
    if (!this.pacienteSeleccionado || !lista.some(p => p.id === this.pacienteSeleccionado?.id)) {
      const normal = this.pacientesFechasNormales[0] || lista[0];
      this.pacienteSeleccionado = normal;
    }
  }

  seleccionarPaciente(p: Paciente) {
    if (window.innerWidth <= 1024) {
      this.verExpediente(p.id);
      return;
    }
    this.pacienteSeleccionado = p;
    this.preCargar(p.id);
    this.cdr.detectChanges();
  }

  irAInicio() {
    this.mostrarEditor = false;
    this.seleccionarApartado(this.apartados[0]);
  }

  abrirConfiguracionPin() {
    window.dispatchEvent(new CustomEvent('gaxiola-abrir-pin-modal'));
  }

  seleccionarApartado(ap: ApartadoMenu) {
    this.mostrarEditor = false;
    this.apartadoActivo = ap;
    this.page = 1;
    const term = (this.searchCtrl.value ?? '').trim();

    if (!ap.filtroFuente && term.length < 2) {
      this.resultado = null;
      this.tiempoBusquedaMs = null;
      this.asegurarSeleccion();
      this.cdr.detectChanges();
      return;
    }

    this.ejecutarBusquedaActual();
  }

  ciclarCopia() {
    const idx = this.apartados.findIndex(a => a.id === this.apartadoActivo.id);
    const sig = this.apartados[(idx + 1) % this.apartados.length];
    this.seleccionarApartado(sig);
  }

  ciclarFiltroEdad() {
    const opciones: ('todas' | '< 40' | '40-65' | '> 65')[] = ['todas', '< 40', '40-65', '> 65'];
    const idx = opciones.indexOf(this.filtroEdad);
    this.filtroEdad = opciones[(idx + 1) % opciones.length];
    this.asegurarSeleccion();
    this.cdr.detectChanges();
  }

  ciclarOrden() {
    const opciones: ('recientes' | 'nombre' | 'registros')[] = ['recientes', 'nombre', 'registros'];
    const idx = opciones.indexOf(this.ordenActual);
    this.ordenActual = opciones[(idx + 1) % opciones.length];
    this.cdr.detectChanges();
  }

  abrirEditorConApartado() {
    if (this.mostrarEditor && this.tipoInicialEditor !== 'Solo Membrete') {
      this.mostrarEditor = false;
      this.cdr.detectChanges();
      return;
    }
    this.tipoInicialEditor = undefined;
    if (this.apartadoActivo.id === '3.5') this.fuenteParaEditor = 'formato carta copia 3.5.doc';
    else if (this.apartadoActivo.id === '4.0') this.fuenteParaEditor = 'formato carta copia 4.0.docx';
    else if (this.apartadoActivo.id === '4.5') this.fuenteParaEditor = 'formato carta copia 4.5.docx';
    else if (this.apartadoActivo.id === 'informes') this.fuenteParaEditor = 'informes médicos 2.doc';
    else this.fuenteParaEditor = 'formato carta copia 5.0.docx';
    this.mostrarEditor = true;
    this.cdr.detectChanges();
  }

  abrirHojaMembretadaSola() {
    this.tipoInicialEditor = 'Solo Membrete';
    this.mostrarEditor = true;
    this.cdr.detectChanges();
  }

  alGuardarEnEditor(_res: { id: number; pacienteId: number; nombreCompleto: string }) {
    this.cargarDatosIniciales();
  }

  contarEnApartado(ap: ApartadoMenu): number {
    if (!this.stats) return 0;
    if (!ap.filtroFuente) return this.stats.totalConsultas;
    const lista = this.stats.porArchivo ?? [];
    return lista
      .filter(x => x.archivo.toLowerCase().includes(ap.filtroFuente.toLowerCase()))
      .reduce((acc, item) => acc + item.totalConsultas, 0);
  }

  formatearCopiaCorta(archivo?: string): string {
    if (!archivo) return 'Copia';
    const primera = archivo.split('|')[0].trim();
    const mCopia = primera.match(/copia\s+(\d+(?:\.\d+)?)/i);
    if (mCopia) return `Copia ${mCopia[1]}`;
    if (primera.toLowerCase().includes('informes')) return 'Informes 2';
    return primera.replace(/\.(docx|doc|odt)$/i, '');
  }

  limpiarNombreArchivo(archivo?: string): string {
    if (!archivo) return '';
    return archivo.split('|')[0].trim().replace(/\.(docx|doc|odt)$/i, '');
  }

  trackByPacienteId(_index: number, item: Paciente): number {
    return item.id;
  }

  preCargar(id: number) {
    this.svc.preCargarPaciente(id);
  }

  buscarRapido(termino: string) {
    this.mostrarEditor = false;
    this.searchCtrl.setValue(termino);
  }

  limpiarBusqueda() {
    this.searchCtrl.setValue('');
    if (this.apartadoActivo.filtroFuente) {
      this.ejecutarBusquedaActual();
    } else {
      this.resultado = null;
      this.tiempoBusquedaMs = null;
      this.asegurarSeleccion();
      this.cdr.detectChanges();
    }
  }

  cambiarPagina(nuevaPagina: number) {
    if (nuevaPagina < 1 || nuevaPagina > this.totalPaginas) return;
    this.page = nuevaPagina;
    const term = (this.searchCtrl.value ?? '').trim();
    const fuente = this.apartadoActivo.filtroFuente;

    if (nuevaPagina === 1 && term.length < 2 && !fuente) {
      this.resultado = null;
      this.asegurarSeleccion();
      this.cdr.detectChanges();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    this.ejecutarBusquedaActual();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private ejecutarBusquedaActual() {
    const term = (this.searchCtrl.value ?? '').trim();
    const fuente = this.apartadoActivo.filtroFuente || '.doc';
    this.loading = true;
    this.cdr.detectChanges();
    const inicio = performance.now();
    this.svc.buscar(term, this.page, this.pageSize, fuente).subscribe({
      next: res => {
        this.tiempoBusquedaMs = Math.max(1, Math.round(performance.now() - inicio));
        this.resultado = res;
        this.loading = false;
        this.asegurarSeleccion();
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  obtenerIniciales(nombre: string): string {
    if (!nombre) return 'P';
    const partes = nombre
      .replace(/^(Ma\.|J\.|M\.)\s*/i, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (partes.length === 0) return 'P';
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  verExpediente(id: number) {
    const ref = this.svc.refDe(id);
    if (!ref) return;
    this.router.navigate(['/expediente', ref]);
  }

  abrirConAccion(id: number, accion: 'consulta' | 'informe') {
    const ref = this.svc.refDe(id);
    if (!ref) return;
    this.router.navigate(['/expediente', ref], { queryParams: { accion } });
  }

  subirArchivo(event: Event) {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    this.importando = true;
    this.importacionEsError = false;
    this.mensajeImportacion = '';
    this.cdr.detectChanges();
    this.svc.subirArchivo(archivo).subscribe({
      next: (r) => {
        this.importando = false;
        this.importacionEsError = false;
        this.mensajeImportacion = `Archivo "${r.archivo}" procesado: ${r.pacientesNuevos} paciente(s) nuevo(s) y ${r.consultasImportadas} registro(s) importado(s) de ${r.totalBloques} bloques.`;
        this.cargarDatosIniciales();
        input.value = '';
        this.cdr.detectChanges();
      },
      error: (e) => {
        this.importando = false;
        this.importacionEsError = true;
        this.mensajeImportacion = e.error?.detail || e.error || 'No se pudo importar el archivo.';
        input.value = '';
        this.cdr.detectChanges();
      }
    });
  }
}
