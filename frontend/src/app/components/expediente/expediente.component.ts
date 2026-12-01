import { Component, OnInit, ChangeDetectorRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ExpedientesService, PacienteDetalle, Consulta } from '../../services/expedientes.service';
import { HojaMembretadaComponent } from '../hoja-membretada/hoja-membretada.component';

// Angular Material
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

interface GrupoAnio {
  anio: string;
  totalEnAnio: number;
  consultas: Consulta[];
}

@Component({
  selector: 'app-expediente',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    HojaMembretadaComponent
  ],
  template: `
    <div class="exp-page">
      <!-- =================================================================== -->
      <!-- BARRA SUPERIOR OSCURA (#0d1726)                                     -->
      <!-- =================================================================== -->
      <header class="topbar no-print">
        <div class="topbar-inner">
          <div class="topbar-left">
            <div class="brand-badge" (click)="regresar()" title="Ir a Expedientes">
              <img src="logo-docapp-badge.png" alt="Logo" class="brand-img" />
            </div>
            <button type="button" class="back-pill" (click)="regresar()">
              <span class="arrow">←</span>
              <span>Expedientes</span>
            </button>
          </div>

          <div class="topbar-right">
            <span class="doctor-name">Dr. David Antonio Gaxiola Gaxiola</span>
          </div>
        </div>
      </header>

      <!-- =================================================================== -->
      <!-- CONTENIDO PRINCIPAL                                                 -->
      <!-- =================================================================== -->
      <main class="exp-container" *ngIf="paciente; else loadingOrError">
        <div class="alert-banner error no-print" *ngIf="error" role="alert">
          <mat-icon>error_outline</mat-icon>
          <span>{{ error }}</span>
        </div>

        <!-- TARJETA SUPERIOR DEL PACIENTE -->
        <section class="patient-header-card no-print">
          <div class="patient-header-left">
            <div class="patient-mint-avatar">
              {{ obtenerIniciales(paciente.nombreCompleto) }}
            </div>

            <div class="patient-title-block">
              <div class="patient-eyebrow">EXPEDIENTE CLÍNICO #{{ paciente.id }}</div>
              <h1 class="patient-name">{{ paciente.nombreCompleto }}</h1>

              <div class="patient-meta-pills">
                <span class="meta-pill" *ngIf="paciente.edad">{{ paciente.edad }} años</span>
                <span class="meta-pill" *ngIf="paciente.fechaNacimiento">
                  Nac. {{ paciente.fechaNacimiento | date:'dd/MM/yyyy' }}
                </span>
                <span class="meta-pill">{{ paciente.consultas.length }} registros</span>
                <span class="meta-pill phone-pill" *ngIf="paciente.telefono">
                  Tel. {{ paciente.telefono }}
                </span>
              </div>
            </div>
          </div>

          <div class="patient-header-actions">
            <button
              *ngIf="!mostrarEditor"
              type="button"
              class="btn-outline-print"
              (click)="imprimirConMembrete()">
              <mat-icon>print</mat-icon>
              <span>Imprimir hoja membretada</span>
            </button>

            <button
              type="button"
              class="btn-teal-new"
              (click)="mostrarEditor ? (mostrarEditor = false) : iniciarNuevaConsulta('Consulta')">
              <mat-icon>{{ mostrarEditor ? 'arrow_back' : 'add' }}</mat-icon>
              <span>{{ mostrarEditor ? 'Volver al historial clínico' : 'Nueva consulta / nota médica' }}</span>
            </button>
          </div>
        </section>

        <!-- EDITOR E IMPRESIÓN EN HOJA MEMBRETADA -->
        <section class="editor-section" *ngIf="mostrarEditor">
          <app-hoja-membretada
            [pacienteId]="paciente.id"
            [nombreInicial]="paciente.nombreCompleto"
            [edadInicial]="paciente.edad"
            [telefonoInicial]="paciente.telefono"
            [fuenteInicial]="paciente.fuenteArchivo || 'formato carta copia 5.0.docx'"
            [tipoInicial]="tipoEditorInicial"
            [consultaInicial]="consultaParaMembrete"
            [mostrarCerrar]="true"
            (guardado)="alGuardarConsulta()"
            (cerrar)="mostrarEditor = false">
          </app-hoja-membretada>
        </section>

        <!-- GRID DE 2 COLUMNAS: HISTORIAL A LA IZQUIERDA + SIGNOS Y DATOS A LA DERECHA -->
        <div class="content-grid no-print" *ngIf="!mostrarEditor">
          <!-- COLUMNA IZQUIERDA: FILTROS + LÍNEA DE TIEMPO AGRUPADA POR AÑO -->
          <div class="timeline-column">
            <!-- Barra de Filtros y Buscador -->
            <div class="filter-bar-card">
              <div class="pills-group">
                <button
                  type="button"
                  class="filter-pill"
                  [class.active]="filtroTipo === 'Todos'"
                  (click)="cambiarFiltroTipo('Todos')">
                  Todos · {{ paciente.consultas.length }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarConsultasMedicas() > 0"
                  [class.active]="filtroTipo === 'Consulta'"
                  (click)="cambiarFiltroTipo('Consulta')">
                  Consultas · {{ contarConsultasMedicas() }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarNotasMedicas() > 0"
                  [class.active]="filtroTipo === 'Nota Médica'"
                  (click)="cambiarFiltroTipo('Nota Médica')">
                  Notas médicas · {{ contarNotasMedicas() }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarRecetas() > 0"
                  [class.active]="filtroTipo === 'Receta'"
                  (click)="cambiarFiltroTipo('Receta')">
                  Recetas · {{ contarRecetas() }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarCitasMedicas() > 0"
                  [class.active]="filtroTipo === 'Cita Médica'"
                  (click)="cambiarFiltroTipo('Cita Médica')">
                  Citas médicas · {{ contarCitasMedicas() }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarPorTipo('Estudio') > 0"
                  [class.active]="filtroTipo === 'Estudio'"
                  (click)="cambiarFiltroTipo('Estudio')">
                  Estudios · {{ contarPorTipo('Estudio') }}
                </button>

                <button
                  type="button"
                  class="filter-pill"
                  *ngIf="contarPorTipo('Informe Médico') > 0"
                  [class.active]="filtroTipo === 'Informe Médico'"
                  (click)="cambiarFiltroTipo('Informe Médico')">
                  Informes · {{ contarPorTipo('Informe Médico') }}
                </button>
              </div>

              <div class="inline-search-box">
                <mat-icon>search</mat-icon>
                <input
                  type="text"
                  [(ngModel)]="filtroTexto"
                  (ngModelChange)="alCambiarFiltroTexto()"
                  placeholder="Buscar nota, medicamento o c..."
                />
                <button *ngIf="filtroTexto" type="button" class="clear-ic" (click)="filtroTexto = ''; alCambiarFiltroTexto()">
                  <mat-icon>close</mat-icon>
                </button>
              </div>
            </div>

            <div class="inline-spinner" *ngIf="cargandoConsultas">
              <mat-spinner diameter="32"></mat-spinner>
              <span>Cargando historial de consultas…</span>
            </div>

            <!-- Estado vacío -->
            <div class="empty-filter" *ngIf="!cargandoConsultas && consultasFiltradas.length === 0">
              <mat-icon>search_off</mat-icon>
              <p>No hay registros en este expediente que coincidan con el filtro seleccionado.</p>
            </div>

            <!-- Grupos por Año (2026, 2025, 2024...) -->
            <ng-container *ngIf="!cargandoConsultas && gruposPorAnio.length > 0">
              <div class="year-group" *ngFor="let grupo of gruposPorAnio">
                <div class="year-heading">
                  <strong class="year-num">{{ grupo.anio }}</strong>
                  <span class="year-count">{{ grupo.totalEnAnio }} {{ grupo.totalEnAnio === 1 ? 'registro' : 'registros' }}</span>
                </div>

                <div class="year-cards">
                  <article
                    *ngFor="let c of grupo.consultas; trackBy: trackByConsultaId"
                    class="timeline-row-card"
                    [class.expanded]="estaAbierta(c.id)">
                    <!-- Fila Resumen Compacta (Estilo Mockup) -->
                    <div class="row-summary" (click)="toggleConsulta(c.id)">
                      <!-- Bloque Fecha (Día + Mes 3 letras) -->
                      <div class="date-col">
                        <span class="day-num">{{ obtenerDia(c.fechaConsulta) }}</span>
                        <span class="month-abbr">{{ obtenerMesAbrev(c.fechaConsulta) }}</span>
                      </div>

                      <!-- Bloque Central (Badges + Signos + Resumen/Diagnóstico) -->
                      <div class="summary-col">
                        <div class="badges-line">
                          <span class="row-type-badge" [ngClass]="obtenerClaseBadge(c)">
                            {{ obtenerEtiquetaBadge(c) }}
                          </span>

                          <span class="vital-chip" *ngIf="c.tensionArterial">
                            TA {{ c.tensionArterial }}
                          </span>

                          <span class="vital-chip" *ngIf="c.peso">
                            {{ formatearPesoChip(c.peso) }}
                          </span>

                          <span class="vital-chip cita-chip" *ngIf="extraerCitaMedica(c) as citaChip">
                            {{ citaChip }}
                          </span>
                        </div>

                        <div class="row-subtext" *ngIf="obtenerSubtextoFila(c) as sub">
                          {{ sub }}
                        </div>
                      </div>

                      <!-- Bloque Derecho (Copia + Abrir en editor + Botón Imprimir) -->
                      <div class="actions-col">
                        <span class="copia-text">{{ formatearCopiaEtiqueta(c.fuenteArchivo || paciente.fuenteArchivo) }}</span>

                        <button
                          type="button"
                          class="btn-open-editor"
                          (click)="cargarEnMembrete($event, c)">
                          Abrir en editor
                        </button>

                        <button
                          type="button"
                          class="btn-icon-print"
                          (click)="imprimirRegistroEnMembrete($event, c)"
                          title="Imprimir en Hoja Membretada">
                          <mat-icon>print</mat-icon>
                        </button>
                      </div>
                    </div>

                    <!-- Contenido Expandible (Formato Formal en Blanco y Negro del Dr. Gaxiola) -->
                    <div class="row-expanded-body" *ngIf="estaAbierta(c.id)">
                      <div class="doctor-word-box">
                        <div class="doc-box-bar">
                          <span class="doc-box-title">
                            <mat-icon>description</mat-icon>
                            Formato Consulta del Dr. Gaxiola ({{ limpiarNombreArchivo(c.fuenteArchivo || paciente.fuenteArchivo) }})
                          </span>
                          <button
                            type="button"
                            class="copy-btn"
                            (click)="copiarTexto(c.id, obtenerTextoFormatoDoctor(c))">
                            <mat-icon>{{ copiadoId === c.id ? 'check' : 'content_copy' }}</mat-icon>
                            {{ copiadoId === c.id ? 'Copiado' : 'Copiar formato' }}
                          </button>
                        </div>

                        <div class="doc-word-layout">
                          <div class="doc-line-header">
                            <span class="doc-pac-name">{{ paciente.nombreCompleto }}</span>
                            <span class="doc-pac-age" *ngIf="paciente.edad">{{ paciente.edad }} a</span>
                            <span class="doc-pac-date">{{ c.fechaConsulta | date:'dd-MM-yyyy' }}</span>
                          </div>

                          <div class="doc-line-vitals" *ngIf="c.tensionArterial || c.peso">
                            <span *ngIf="c.tensionArterial">Ta {{ c.tensionArterial }}</span>
                            <span *ngIf="c.peso">Peso {{ c.peso }}</span>
                          </div>

                          <pre class="doc-line-rx" *ngIf="c.medicamentos">{{ c.medicamentos }}</pre>
                          <div class="doc-line-nota" *ngIf="c.notasClinicas">{{ c.notasClinicas }}</div>
                          <pre class="doc-line-rx" *ngIf="!c.medicamentos && !c.notasClinicas && c.textoCompleto">{{ c.textoCompleto }}</pre>
                        </div>
                      </div>

                      <!-- Desglose Formal en Blanco y Negro (Receta, Cita Médica, Nota Médica y Diagnóstico separados) -->
                      <div class="desglose-grid" *ngIf="c.diagnostico || c.notasClinicas || c.medicamentos">
                        <div class="clinical-block dx" *ngIf="c.diagnostico">
                          <div class="block-header">
                            <mat-icon>medical_information</mat-icon>
                            <span>Diagnóstico (IDx)</span>
                          </div>
                          <div class="block-body dx-text">{{ c.diagnostico }}</div>
                        </div>

                        <div class="clinical-block rx" *ngIf="c.medicamentos">
                          <div class="block-header">
                            <mat-icon>medication</mat-icon>
                            <span>Receta / Medicamentos</span>
                          </div>
                          <pre class="block-body rx-text">{{ c.medicamentos }}</pre>
                        </div>

                        <div class="clinical-block cita" *ngIf="extraerCitaMedica(c) as citaDesglose">
                          <div class="block-header">
                            <mat-icon>event_available</mat-icon>
                            <span>Cita Médica / Próximo Control</span>
                          </div>
                          <div class="block-body dx-text">{{ citaDesglose }}</div>
                        </div>

                        <div class="clinical-block notes" *ngIf="extraerNotaSinCita(c) as notaDesglose">
                          <div class="block-header">
                            <mat-icon>clinical_notes</mat-icon>
                            <span>Nota Médica / Evolución</span>
                          </div>
                          <div class="block-body notes-text">{{ notaDesglose }}</div>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              </div>

              <!-- Botón "Mostrar X registros más" -->
              <button
                *ngIf="registrosRestantes > 0"
                type="button"
                class="btn-show-more"
                (click)="mostrarMasRegistros()">
                Mostrar {{ registrosRestantes }} {{ registrosRestantes === 1 ? 'registro más' : 'registros más' }}
              </button>
            </ng-container>
          </div>

          <!-- COLUMNA DERECHA: TARJETAS DE ÚLTIMOS SIGNOS Y DATOS DEL PACIENTE -->
          <aside class="right-cards-column">
            <!-- Tarjeta 1: Últimos signos -->
            <div class="side-card">
              <h3 class="side-card-title">Últimos signos</h3>

              <div class="sign-block">
                <div class="sign-meta">
                  TA <span *ngIf="ultimaConsultaConTa">· {{ ultimaConsultaConTa.fechaConsulta | date:'dd/MM/yyyy' }}</span>
                </div>
                <div class="sign-big-value">
                  {{ ultimaConsultaConTa?.tensionArterial || '—' }}
                </div>
              </div>

              <div class="sign-block">
                <div class="sign-meta">
                  Peso <span *ngIf="ultimaConsultaConPeso">· {{ ultimaConsultaConPeso.fechaConsulta | date:'dd/MM/yyyy' }}</span>
                </div>
                <div class="sign-big-value">
                  {{ ultimaConsultaConPeso ? formatearPesoChip(ultimaConsultaConPeso.peso) : '—' }}
                </div>
                <div class="sign-diff" *ngIf="comparacionPesoTexto">
                  {{ comparacionPesoTexto }}
                </div>
              </div>
            </div>

            <!-- Tarjeta 2: Datos del paciente -->
            <div class="side-card">
              <h3 class="side-card-title">Datos del paciente</h3>

              <div class="patient-kv-list">
                <div class="kv-row">
                  <span class="kv-label">Edad</span>
                  <strong class="kv-val">{{ paciente.edad ? paciente.edad + ' años' : '—' }}</strong>
                </div>

                <div class="kv-row">
                  <span class="kv-label">Nacimiento</span>
                  <strong class="kv-val">
                    {{ paciente.fechaNacimiento ? (paciente.fechaNacimiento | date:'dd/MM/yyyy') : calcularAnioNacimientoAprox(paciente.edad) }}
                  </strong>
                </div>

                <div class="kv-row">
                  <span class="kv-label">Registros</span>
                  <strong class="kv-val">{{ paciente.consultas.length }}</strong>
                </div>
              </div>

              <div class="origin-copy-group">
                <label class="origin-label">Copia de origen</label>
                <select
                  class="origin-select"
                  [ngModel]="obtenerCopiaPrincipalPaciente()"
                  (ngModelChange)="cambiarCopiaPaciente($event)">
                  <option value="formato carta copia 3.5.doc">formato carta copia 3.5</option>
                  <option value="formato carta copia 4.0.docx">formato carta copia 4.0</option>
                  <option value="formato carta copia 4.5.docx">formato carta copia 4.5</option>
                  <option value="formato carta copia 5.0.docx">formato carta copia 5.0</option>
                  <option value="informes médicos 2.doc">informes médicos 2</option>
                </select>
              </div>

              <!-- Botón punteado para asignar o editar teléfono -->
              <button
                *ngIf="!editandoTelefono"
                type="button"
                class="btn-dashed-phone"
                (click)="abrirEditorTelefono()">
                <mat-icon>call</mat-icon>
                <span>{{ paciente.telefono ? paciente.telefono : 'Asignar teléfono' }}</span>
              </button>

              <!-- Editor inline de teléfono -->
              <div class="tel-inline-form" *ngIf="editandoTelefono">
                <input
                  type="text"
                  [(ngModel)]="telefonoTemp"
                  placeholder="Ej. 462-123-4567"
                  (keyup.enter)="guardarTelefono()"
                  (keyup.escape)="editandoTelefono = false"
                />
                <div class="tel-inline-btns">
                  <button type="button" class="btn-save-tel" (click)="guardarTelefono()">Guardar</button>
                  <button type="button" class="btn-cancel-tel" (click)="editandoTelefono = false">Cancelar</button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <ng-template #loadingOrError>
        <div class="state-center" *ngIf="!error">
          <mat-spinner diameter="40"></mat-spinner>
          <p>Cargando expediente clínico…</p>
        </div>
        <div class="state-center" *ngIf="error">
          <mat-icon class="err-icon">error_outline</mat-icon>
          <h3>{{ error }}</h3>
          <button class="btn-teal-new" type="button" (click)="regresar()">
            ← Volver a expedientes
          </button>
        </div>
      </ng-template>
    </div>
  `,
  styles: [`
    .exp-page {
      min-height: 100vh;
      background: #f8fafc;
      color: #0f172a;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    /* ========================================================================= */
    /* TOPBAR OSCURO (#0d1726)                                                   */
    /* ========================================================================= */
    .topbar {
      background: #0d1726;
      color: #ffffff;
      height: 56px;
      display: flex;
      align-items: center;
      position: sticky;
      top: 0;
      z-index: 30;
      border-bottom: 1px solid #1e293b;
    }
    .topbar-inner {
      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      padding: 0 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-badge {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      background: #10b981;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      cursor: pointer;
      flex-shrink: 0;
    }
    .brand-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .back-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.16);
      color: #f8fafc;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .back-pill:hover {
      background: rgba(255, 255, 255, 0.12);
    }
    .back-pill .arrow {
      font-size: 13px;
      line-height: 1;
    }
    .doctor-name {
      font-size: 12.5px;
      font-weight: 500;
      color: #cbd5e1;
    }

    /* ========================================================================= */
    /* CONTENEDOR PRINCIPAL                                                      */
    /* ========================================================================= */
    .exp-container {
      max-width: 1060px;
      margin: 0 auto;
      padding: 22px 24px 60px;
    }

    .alert-banner.error {
      display: flex; align-items: center; gap: 10px;
      background: #fef2f2; border: 1px solid #fecaca; color: #991b1b;
      padding: 12px 16px; border-radius: 12px; margin-bottom: 16px; font-size: 13.5px;
    }

    /* ========================================================================= */
    /* TARJETA SUPERIOR DEL PACIENTE                                             */
    /* ========================================================================= */
    .patient-header-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 20px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 18px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
    }
    .patient-header-left {
      display: flex;
      align-items: center;
      gap: 16px;
      min-width: 0;
    }
    .patient-mint-avatar {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #d1fae5;
      color: #0f766e;
      font-size: 18px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .patient-title-block {
      min-width: 0;
    }
    .patient-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      color: #64748b;
      text-transform: uppercase;
      margin-bottom: 2px;
    }
    .patient-name {
      margin: 0 0 7px;
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      line-height: 1.2;
    }
    .patient-meta-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .meta-pill {
      background: #f1f5f9;
      color: #334155;
      font-size: 11.5px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: 999px;
    }
    .meta-pill.phone-pill {
      background: #f0fdf9;
      color: #0f766e;
      border: 1px solid #99f6e4;
    }

    .patient-header-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .btn-outline-print {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 9px 16px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-outline-print:hover {
      background: #f8fafc;
      border-color: #94a3b8;
    }
    .btn-outline-print mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #334155;
    }

    .btn-teal-new {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #11695b;
      border: 1px solid #11695b;
      color: #ffffff;
      padding: 9px 18px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn-teal-new:hover {
      background: #0d5449;
    }
    .btn-teal-new mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .editor-section {
      margin-bottom: 24px;
    }

    /* ========================================================================= */
    /* GRID DE 2 COLUMNAS                                                        */
    /* ========================================================================= */
    .content-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 280px;
      gap: 18px;
      align-items: start;
      width: 100%;
      min-width: 0;
    }
    .timeline-column {
      min-width: 0;
      max-width: 100%;
    }

    /* Barra de filtros blanca */
    .filter-bar-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 20px;
      min-width: 0;
      max-width: 100%;
    }
    .pills-group {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .filter-pill {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      color: #334155;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s;
      white-space: nowrap;
    }
    .filter-pill.active {
      background: #11695b;
      border-color: #11695b;
      color: #ffffff;
    }
    .filter-pill:hover:not(.active) {
      background: #f8fafc;
      border-color: #cbd5e1;
    }

    .inline-search-box {
      display: flex;
      align-items: center;
      gap: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 999px;
      padding: 5px 12px;
      flex: 1 1 180px;
      max-width: 240px;
      min-width: 150px;
    }
    .inline-search-box mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #94a3b8;
      flex-shrink: 0;
    }
    .inline-search-box input {
      border: none;
      outline: none;
      background: transparent;
      font-size: 12px;
      color: #0f172a;
      width: 100%;
    }
    .inline-search-box input::placeholder {
      color: #94a3b8;
    }
    .clear-ic {
      background: transparent;
      border: none;
      padding: 0;
      display: flex;
      cursor: pointer;
      color: #94a3b8;
    }

    /* Grupos por Año */
    .year-group {
      margin-bottom: 22px;
    }
    .year-heading {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 10px;
      padding: 0 2px;
    }
    .year-num {
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
    }
    .year-count {
      font-size: 12px;
      color: #64748b;
      font-weight: 500;
    }

    .year-cards {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    /* Tarjeta de cada registro en la línea de tiempo */
    .timeline-row-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .timeline-row-card:hover {
      border-color: #cbd5e1;
    }
    .timeline-row-card.expanded {
      border-color: #94a3b8;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
    }

    .row-summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 13px 16px;
      cursor: pointer;
      user-select: none;
    }
    .row-summary:hover {
      background: #fcfdfd;
    }

    .date-col {
      width: 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      text-align: center;
    }
    .day-num {
      font-size: 18px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.05;
      font-variant-numeric: tabular-nums;
    }
    .month-abbr {
      font-size: 9.5px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-top: 2px;
    }

    .summary-col {
      flex: 1;
      min-width: 0;
    }
    .badges-line {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
    }
    .row-type-badge {
      font-size: 10.5px;
      font-weight: 700;
      padding: 3px 9px;
      border-radius: 6px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      background: #f1f5f9;
      color: #334155;
      border: 1px solid #e2e8f0;
      white-space: nowrap;
    }
    .badge-receta {
      background: #f0fdf4;
      color: #166534;
      border-color: #bbf7d0;
    }
    .badge-consulta-nota,
    .badge-estudio,
    .badge-informe,
    .badge-cita {
      background: #f8fafc;
      color: #334155;
      border-color: #cbd5e1;
    }

    .vital-chip {
      background: #f1f5f9;
      color: #334155;
      font-size: 11px;
      font-weight: 600;
      padding: 2.5px 9px;
      border-radius: 999px;
      font-variant-numeric: tabular-nums;
    }

    .row-subtext {
      margin-top: 4px;
      font-size: 12.5px;
      color: #334155;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .actions-col {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .copia-text {
      font-size: 11.5px;
      color: #64748b;
      margin-right: 2px;
      white-space: nowrap;
    }
    .btn-open-editor {
      background: #f0fdf9;
      border: 1px solid #99f6e4;
      color: #0f766e;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.14s;
      white-space: nowrap;
    }
    .btn-open-editor:hover {
      background: #d1fae5;
    }
    .btn-icon-print {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.14s;
    }
    .btn-icon-print:hover {
      background: #f1f5f9;
      color: #0f172a;
      border-color: #cbd5e1;
    }
    .btn-icon-print mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    /* Cuerpo Expandido Formal en Blanco y Negro */
    .row-expanded-body {
      padding: 12px 16px 16px;
      border-top: 1px solid #f1f5f9;
      background: #fcfdfd;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .doctor-word-box {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      background: #ffffff;
      overflow: hidden;
    }
    .doc-box-bar {
      display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: 8px;
      padding: 7px 14px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
    }
    .doc-box-title {
      display: flex; align-items: center; gap: 6px;
      font-size: 11px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.03em;
    }
    .doc-box-title mat-icon { font-size: 15px; width: 15px; height: 15px; color: #475569; }
    .doc-word-layout {
      padding: 14px 18px;
      font-family: Arial, Helvetica, sans-serif;
      color: #000000;
      background: #ffffff;
    }
    .doc-line-header {
      display: flex; align-items: baseline; justify-content: space-between;
      flex-wrap: wrap; gap: 6px 16px;
      font-size: 11pt; font-weight: 700; font-style: italic;
      margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px dashed #e2e8f0;
    }
    .doc-pac-name { flex: 1 1 180px; word-break: break-word; }
    .doc-pac-age { margin: 0 8px; white-space: nowrap; }
    .doc-pac-date { white-space: nowrap; }
    .doc-line-vitals {
      display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px 20px;
      font-size: 10.5pt; margin-bottom: 10px;
    }
    .doc-line-rx {
      margin: 0 0 12px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
      color: #000000;
    }
    .doc-line-nota {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      line-height: 1.5;
      text-align: justify;
      white-space: pre-wrap;
      word-break: break-word;
      color: #000000;
    }

    .desglose-grid {
      display: flex; flex-direction: column; gap: 10px;
    }
    .clinical-block {
      border-radius: 8px; border: 1px solid #cbd5e1; overflow: hidden; background: #ffffff;
    }
    .block-header {
      display: flex; align-items: center; gap: 8px;
      padding: 7px 14px; font-size: 11px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.04em;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc; color: #0f172a;
    }
    .block-header mat-icon { font-size: 15px; width: 15px; height: 15px; color: #334155; }
    .block-body {
      padding: 10px 14px; margin: 0; font-size: 13.5px; line-height: 1.55;
      color: #000000; font-family: Arial, Helvetica, sans-serif; word-break: break-word;
    }
    .clinical-block.dx .dx-text { font-weight: 700; color: #000000; }
    .clinical-block.rx .rx-text { font-family: Arial, Helvetica, sans-serif; white-space: pre-wrap; color: #000000; }
    .clinical-block.notes .notes-text { white-space: pre-wrap; color: #000000; text-align: justify; }

    .copy-btn {
      display: inline-flex; align-items: center; gap: 4px;
      background: #ffffff; border: 1px solid #cbd5e1; color: #0f172a;
      padding: 4px 10px; border-radius: 6px; font-size: 11.5px; font-weight: 600;
      cursor: pointer; white-space: nowrap;
    }
    .copy-btn:hover { background: #f1f5f9; }
    .copy-btn mat-icon { font-size: 14px; width: 14px; height: 14px; }

    /* Botón Mostrar más */
    .btn-show-more {
      width: 100%;
      padding: 11px 16px;
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
      font-size: 12.5px;
      font-weight: 700;
      color: #0f172a;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn-show-more:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
    }

    /* ========================================================================= */
    /* COLUMNA DERECHA: TARJETAS DE ÚLTIMOS SIGNOS Y DATOS DEL PACIENTE          */
    /* ========================================================================= */
    .right-cards-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
      position: sticky;
      top: 76px;
    }
    .side-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 18px 20px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
    }
    .side-card-title {
      margin: 0 0 14px;
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
    }

    .sign-block + .sign-block {
      margin-top: 14px;
      padding-top: 14px;
      border-top: 1px solid #f1f5f9;
    }
    .sign-meta {
      font-size: 11.5px;
      color: #64748b;
      font-weight: 500;
    }
    .sign-big-value {
      font-size: 26px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      line-height: 1.2;
      margin-top: 2px;
      font-variant-numeric: tabular-nums;
    }
    .sign-diff {
      font-size: 11.5px;
      color: #64748b;
      margin-top: 3px;
    }

    .patient-kv-list {
      display: flex;
      flex-direction: column;
    }
    .kv-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 0;
      border-bottom: 1px solid #f1f5f9;
      font-size: 12.5px;
    }
    .kv-label {
      color: #64748b;
    }
    .kv-val {
      color: #0f172a;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .origin-copy-group {
      margin-top: 12px;
    }
    .origin-label {
      display: block;
      font-size: 11.5px;
      color: #64748b;
      margin-bottom: 6px;
    }
    .origin-select {
      width: 100%;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 8px 10px;
      font-size: 12.5px;
      font-weight: 600;
      color: #0f172a;
      outline: none;
      cursor: pointer;
    }
    .origin-select:focus {
      border-color: #11695b;
    }

    .btn-dashed-phone {
      margin-top: 12px;
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: #ffffff;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
      padding: 9px 12px;
      font-size: 12.5px;
      font-weight: 600;
      color: #0f172a;
      cursor: pointer;
      transition: all 0.14s;
    }
    .btn-dashed-phone:hover {
      background: #f8fafc;
      border-color: #94a3b8;
    }
    .btn-dashed-phone mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
      color: #475569;
    }

    .tel-inline-form {
      margin-top: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .tel-inline-form input {
      width: 100%;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 7px 10px;
      font-size: 12.5px;
      outline: none;
    }
    .tel-inline-btns {
      display: flex;
      gap: 6px;
    }
    .btn-save-tel {
      flex: 1;
      background: #11695b;
      color: #ffffff;
      border: none;
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-cancel-tel {
      background: #f1f5f9;
      color: #475569;
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 12px;
      cursor: pointer;
    }

    .inline-spinner {
      display: flex; align-items: center; justify-content: center; gap: 12px;
      padding: 40px 16px; color: #475569; font-weight: 500;
    }
    .empty-filter {
      background: #ffffff; border: 1px dashed #cbd5e1; border-radius: 14px;
      padding: 36px 20px; text-align: center; color: #64748b;
    }
    .empty-filter mat-icon { font-size: 40px; width: 40px; height: 40px; color: #94a3b8; }

    .state-center {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 80px 20px; color: #475569; text-align: center; gap: 12px;
    }
    .err-icon { font-size: 52px; width: 52px; height: 52px; color: #ef4444; }

    /* ========================================================================= */
    /* RESPONSIVIDAD E IMPRESIÓN                                                */
    /* ========================================================================= */
    @media (max-width: 900px) {
      .content-grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .right-cards-column {
        position: static;
        order: -1;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 12px;
        min-width: 0;
        max-width: 100%;
      }
    }

    @media (max-width: 640px) {
      .topbar-inner {
        padding: 0 12px;
      }
      .doctor-name {
        font-size: 11.5px;
        max-width: 155px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .exp-container {
        padding: 14px 10px 44px;
        width: 100%;
        max-width: 100vw;
        overflow-x: hidden;
      }
      .patient-header-card {
        padding: 15px 14px;
        flex-direction: column;
        align-items: stretch;
        gap: 14px;
      }
      .patient-mint-avatar {
        width: 46px;
        height: 46px;
        font-size: 15px;
      }
      .patient-name {
        font-size: 18.5px;
      }
      .patient-header-actions {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .btn-outline-print,
      .btn-teal-new {
        width: 100%;
        justify-content: center;
        padding: 10px 14px;
      }
      .right-cards-column {
        grid-template-columns: minmax(0, 1fr);
      }
      .side-card {
        padding: 14px 16px;
      }
      .sign-big-value {
        font-size: 22px;
      }
      .filter-bar-card {
        padding: 10px;
      }
      .pills-group {
        width: 100%;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .pills-group::-webkit-scrollbar {
        display: none;
      }
      .inline-search-box {
        max-width: 100%;
        width: 100%;
        flex: 1 1 100%;
        padding: 7px 12px;
      }
      .row-summary {
        flex-wrap: wrap;
        padding: 12px;
        gap: 10px;
      }
      .row-subtext {
        white-space: normal;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
      .actions-col {
        width: 100%;
        justify-content: space-between;
        padding-top: 8px;
        border-top: 1px dashed #f1f5f9;
      }
      .btn-open-editor {
        margin-left: auto;
      }
      .row-expanded-body {
        padding: 10px 12px 14px;
      }
      .doc-word-layout {
        padding: 12px;
      }
    }

    @media print {
      .no-print {
        display: none !important;
      }
      .exp-page,
      .exp-container,
      .editor-section {
        display: block !important;
        background: #ffffff !important;
        padding: 0 !important;
        margin: 0 !important;
        min-height: 0 !important;
        height: auto !important;
        width: 100% !important;
        max-width: 100% !important;
      }
    }
  `]
})
export class ExpedienteComponent implements OnInit {
  paciente: PacienteDetalle | null = null;
  cargandoConsultas = false;
  error = '';
  filtroTipo = 'Todos';
  filtroTexto = '';
  abiertas = new Set<number>();
  editandoTelefono = false;
  telefonoTemp = '';
  copiadoId: number | null = null;

  limiteVisible = 10;

  @ViewChild(HojaMembretadaComponent) hojaMembretadaRef?: HojaMembretadaComponent;

  mostrarEditor = false;
  tipoEditorInicial?: 'Consulta' | 'Nota Médica' | 'Receta' | 'Estudio' | 'Informe Médico' | 'Solo Membrete';
  consultaParaMembrete: Consulta | null = null;

  private readonly mesesCortos = [
    'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
    'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'
  ];

  private readonly mesesLargos = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private svc: ExpedientesService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    const ref = this.route.snapshot.paramMap.get('ref') ?? '';
    const id = this.svc.idDeRef(ref);
    const accion = this.route.snapshot.queryParamMap.get('accion');

    if (accion === 'consulta') {
      this.tipoEditorInicial = 'Consulta';
      this.mostrarEditor = true;
    } else if (accion === 'informe') {
      this.tipoEditorInicial = 'Informe Médico';
      this.mostrarEditor = true;
    }

    const enCache = id !== undefined ? this.svc.obtenerExpedienteCache(id) : undefined;
    if (enCache) {
      this.paciente = enCache;
      this.cdr.detectChanges();
      return;
    }

    const resumen = id !== undefined ? this.svc.obtenerResumenCache(id) : undefined;
    if (resumen) {
      this.paciente = {
        id: resumen.id,
        ref: resumen.ref,
        nombreCompleto: resumen.nombreCompleto,
        edad: resumen.edad,
        fechaNacimiento: resumen.fechaNacimiento,
        telefono: resumen.telefono,
        fuenteArchivo: resumen.fuenteArchivo,
        consultas: []
      };
      this.cargandoConsultas = true;
      this.cdr.detectChanges();
    }

    this.cargarExpediente(ref);
  }

  private cargarExpediente(ref: string, forzar = false) {
    this.svc.getPacientePorRef(ref, forzar).subscribe({
      next: p => {
        this.paciente = p;
        this.cargandoConsultas = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cargandoConsultas = false;
        this.error = 'No se pudo cargar el expediente del paciente.';
        this.cdr.detectChanges();
      }
    });
  }

  iniciarNuevaConsulta(tipo: 'Consulta' | 'Informe Médico') {
    this.consultaParaMembrete = null;
    this.tipoEditorInicial = tipo;
    this.mostrarEditor = true;
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cargarEnMembrete(event: Event, c: Consulta) {
    event.stopPropagation();
    this.consultaParaMembrete = c;
    this.mostrarEditor = true;
    this.cdr.detectChanges();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private lanzarImpresionLimpia() {
    if (this.hojaMembretadaRef) {
      this.hojaMembretadaRef.imprimirHoja();
    }
  }

  imprimirRegistroEnMembrete(event: Event, c: Consulta) {
    event.stopPropagation();
    this.tipoEditorInicial = undefined;
    this.consultaParaMembrete = c;
    this.mostrarEditor = true;
    this.cdr.detectChanges();
    setTimeout(() => this.lanzarImpresionLimpia(), 120);
  }

  imprimirConMembrete() {
    this.consultaParaMembrete = null;
    this.tipoEditorInicial = 'Solo Membrete';
    this.mostrarEditor = true;
    this.cdr.detectChanges();
    setTimeout(() => this.lanzarImpresionLimpia(), 120);
  }

  alGuardarConsulta() {
    if (!this.paciente) return;
    this.mostrarEditor = false;
    this.cargarExpediente(this.paciente.ref, true);
  }

  // ===========================================================================
  // CÁLCULO DE ÚLTIMOS SIGNOS VITALES Y DIFERENCIA DE PESO (TARJETA DERECHA)
  // ===========================================================================
  get ultimaConsultaConTa(): Consulta | undefined {
    if (!this.paciente) return undefined;
    return this.paciente.consultas.find(c => !!(c.tensionArterial && c.tensionArterial.trim()));
  }

  get ultimaConsultaConPeso(): Consulta | undefined {
    if (!this.paciente) return undefined;
    return this.paciente.consultas.find(c => this.extraerNumeroPeso(c.peso) !== null);
  }

  get comparacionPesoTexto(): string {
    if (!this.paciente) return '';
    const conPeso = this.paciente.consultas.filter(c => this.extraerNumeroPeso(c.peso) !== null);
    if (conPeso.length < 2) return '';

    const actual = this.extraerNumeroPeso(conPeso[0].peso);
    const anterior = this.extraerNumeroPeso(conPeso[1].peso);
    if (actual === null || anterior === null) return '';

    const diff = Number((actual - anterior).toFixed(1));
    const fechaAnt = this.formatearMesAnioTexto(conPeso[1].fechaConsulta);
    if (diff === 0) {
      return `Sin cambios respecto a ${fechaAnt}`;
    }
    const abs = Math.abs(diff);
    return diff < 0
      ? `${abs} kg menos que en ${fechaAnt}`
      : `${abs} kg más que en ${fechaAnt}`;
  }

  private extraerNumeroPeso(peso?: string): number | null {
    if (!peso) return null;
    const m = peso.match(/(\d+(?:\.\d+)?)/);
    if (!m) return null;
    const val = parseFloat(m[1]);
    return isNaN(val) ? null : val;
  }

  private formatearMesAnioTexto(fechaIso?: string): string {
    if (!fechaIso) return 'consulta previa';
    const partes = fechaIso.slice(0, 10).split('-');
    if (partes.length < 2) return fechaIso;
    const anio = partes[0];
    const mesIdx = Math.max(0, Math.min(11, parseInt(partes[1], 10) - 1));
    return `${this.mesesLargos[mesIdx]} de ${anio}`;
  }

  calcularAnioNacimientoAprox(edad?: number): string {
    if (!edad || edad <= 0) return '—';
    const anioNac = new Date().getFullYear() - edad;
    return `Aprox. ${anioNac}`;
  }

  obtenerCopiaPrincipalPaciente(): string {
    if (!this.paciente?.fuenteArchivo) return 'formato carta copia 3.5.doc';
    return this.paciente.fuenteArchivo.split('|')[0].trim();
  }

  // ===========================================================================
  // FORMATOS DE TARJETA DE LÍNEA DE TIEMPO Y AGRUPACIÓN POR AÑO
  // ===========================================================================
  obtenerDia(fechaIso?: string): string {
    if (!fechaIso) return '—';
    const partes = fechaIso.slice(0, 10).split('-');
    return partes.length === 3 ? partes[2] : '—';
  }

  obtenerMesAbrev(fechaIso?: string): string {
    if (!fechaIso) return '';
    const partes = fechaIso.slice(0, 10).split('-');
    if (partes.length < 2) return '';
    const idx = Math.max(0, Math.min(11, parseInt(partes[1], 10) - 1));
    return this.mesesCortos[idx];
  }

  tieneReceta(c: Consulta): boolean {
    return !!(c.medicamentos && c.medicamentos.trim().length > 0) || c.tipoRegistro === 'Receta';
  }

  private separarCitaYNota(notasRaw?: string): { cita: string; nota: string } {
    const raw = (notasRaw ?? '').trim();
    if (!raw) return { cita: '', nota: '' };

    // Caso 1: "Cita en X semanas/meses (Nota clínica..." con o sin paréntesis de cierre
    const mParentesis = raw.match(/^(Cita[^(\n]{0,75}?)\s*\(([\s\S]*)$/i);
    if (mParentesis) {
      const cita = mParentesis[1].trim();
      const nota = mParentesis[2].replace(/\)\s*$/, '').trim();
      return { cita, nota };
    }

    // Caso 2: Empieza con "Cita..." seguido de punto o salto de línea
    const mPunto = raw.match(/^(Cita[^.\n]{0,65})(?:[.\n]+\s*([\s\S]*))?$/i);
    if (mPunto) {
      return {
        cita: mPunto[1].trim(),
        nota: (mPunto[2] ?? '').trim()
      };
    }

    return { cita: '', nota: raw };
  }

  extraerCitaMedica(c: Consulta): string {
    return this.separarCitaYNota(c.notasClinicas).cita;
  }

  extraerNotaSinCita(c: Consulta): string {
    return this.separarCitaYNota(c.notasClinicas).nota;
  }

  mostrarBadgePrincipal(c: Consulta): boolean {
    if (c.tipoRegistro === 'Informe Médico' || c.tipoRegistro === 'Estudio') return true;
    const notaSinCita = this.extraerNotaSinCita(c);
    if (notaSinCita.length > 0 || c.tipoRegistro === 'Nota Médica') return true;
    return !this.tieneReceta(c) && !this.extraerCitaMedica(c);
  }

  obtenerEtiquetaBadge(c: Consulta): string {
    if (c.tipoRegistro === 'Informe Médico') return 'INFORME MÉDICO';
    if (c.tipoRegistro === 'Estudio') return 'ESTUDIO';
    const tieneNotas = this.extraerNotaSinCita(c).length > 0;
    const tieneRx = this.tieneReceta(c);
    const cita = this.extraerCitaMedica(c);

    if (tieneNotas && tieneRx) {
      return 'CONSULTA + NOTA';
    }
    if (tieneNotas && !tieneRx) {
      return 'NOTA MÉDICA';
    }
    if (tieneRx && !tieneNotas) {
      return 'RECETA';
    }
    if (cita && !tieneNotas && !tieneRx) {
      return 'CITA MÉDICA';
    }
    if (c.tipoRegistro === 'Nota Médica') return 'NOTA MÉDICA';
    if (c.tipoRegistro === 'Receta') return 'RECETA';
    return 'CONSULTA';
  }

  obtenerClaseBadge(c: Consulta): string {
    const etq = this.obtenerEtiquetaBadge(c);
    if (etq === 'RECETA') return 'badge-receta';
    if (etq === 'ESTUDIO') return 'badge-estudio';
    if (etq === 'INFORME MÉDICO') return 'badge-informe';
    return 'badge-consulta-nota';
  }

  obtenerSubtextoFila(c: Consulta): string {
    if (c.diagnostico && c.diagnostico.trim()) {
      return c.diagnostico.trim();
    }
    if (c.medicamentos && c.medicamentos.trim()) {
      const primeraLinea = c.medicamentos.trim().split('\n')[0].replace(/^\d+\.-\s*/, '');
      return primeraLinea;
    }
    const notaSinCita = this.extraerNotaSinCita(c);
    if (notaSinCita) {
      return notaSinCita.split('\n')[0];
    }
    return '';
  }

  formatearPesoChip(peso?: string): string {
    if (!peso) return '';
    const limpio = peso.trim();
    return limpio.toLowerCase().includes('kg') ? limpio : `${limpio} kg`;
  }

  formatearCopiaEtiqueta(archivo?: string): string {
    if (!archivo) return 'Copia 3.5';
    const partes = archivo.split('|').map(p => p.trim().toLowerCase());
    const nums: string[] = [];
    for (const p of partes) {
      if (p.includes('3.5') && !nums.includes('3.5')) nums.push('3.5');
      else if (p.includes('4.0') && !nums.includes('4.0')) nums.push('4.0');
      else if (p.includes('4.5') && !nums.includes('4.5')) nums.push('4.5');
      else if (p.includes('5.0') && !nums.includes('5.0')) nums.push('5.0');
      else if (p.includes('informes') && !nums.includes('Informes 2')) nums.push('Informes 2');
    }
    if (nums.length === 0) return this.limpiarNombreArchivo(archivo);
    if (nums.length === 1) {
      return nums[0].startsWith('Informes') ? nums[0] : `Copia ${nums[0]}`;
    }
    return `Copia ${nums.slice(0, -1).join(', ')} y ${nums[nums.length - 1]}`;
  }

  get consultasFiltradas(): Consulta[] {
    if (!this.paciente) return [];
    const texto = this.filtroTexto.trim().toLowerCase();
    return this.paciente.consultas.filter(c => {
      if (this.filtroTipo === 'Nota Médica') {
        const esNota = c.tipoRegistro === 'Nota Médica' || this.extraerNotaSinCita(c).length > 0;
        if (!esNota) return false;
      } else if (this.filtroTipo === 'Receta') {
        if (!this.tieneReceta(c)) return false;
      } else if (this.filtroTipo === 'Cita Médica') {
        if (!this.extraerCitaMedica(c)) return false;
      } else if (this.filtroTipo === 'Consulta') {
        const esConsulta = (c.tipoRegistro || 'Consulta') === 'Consulta' || !!(c.notasClinicas && c.notasClinicas.trim());
        if (!esConsulta) return false;
      } else if (this.filtroTipo !== 'Todos' && (c.tipoRegistro || 'Consulta') !== this.filtroTipo) {
        return false;
      }

      if (!texto) return true;
      return (
        (c.diagnostico?.toLowerCase().includes(texto) ?? false) ||
        (c.medicamentos?.toLowerCase().includes(texto) ?? false) ||
        (c.notasClinicas?.toLowerCase().includes(texto) ?? false) ||
        (c.textoCompleto?.toLowerCase().includes(texto) ?? false) ||
        (c.tipoRegistro?.toLowerCase().includes(texto) ?? false) ||
        (c.fuenteArchivo?.toLowerCase().includes(texto) ?? false) ||
        (c.fechaConsulta?.toLowerCase().includes(texto) ?? false)
      );
    });
  }

  get consultasVisibles(): Consulta[] {
    return this.consultasFiltradas.slice(0, this.limiteVisible);
  }

  get registrosRestantes(): number {
    return Math.max(0, this.consultasFiltradas.length - this.limiteVisible);
  }

  mostrarMasRegistros() {
    this.limiteVisible += 15;
    this.cdr.detectChanges();
  }

  alCambiarFiltroTexto() {
    this.limiteVisible = 10;
    this.cdr.detectChanges();
  }

  get gruposPorAnio(): GrupoAnio[] {
    const todasFiltradas = this.consultasFiltradas;
    const conteoTotalPorAnio = new Map<string, number>();
    for (const c of todasFiltradas) {
      const anio = c.fechaConsulta ? c.fechaConsulta.slice(0, 4) : 'Sin año';
      conteoTotalPorAnio.set(anio, (conteoTotalPorAnio.get(anio) ?? 0) + 1);
    }

    const gruposMap = new Map<string, Consulta[]>();
    for (const c of this.consultasVisibles) {
      const anio = c.fechaConsulta ? c.fechaConsulta.slice(0, 4) : 'Sin año';
      const arr = gruposMap.get(anio) ?? [];
      arr.push(c);
      gruposMap.set(anio, arr);
    }

    const resultado: GrupoAnio[] = [];
    gruposMap.forEach((consultas, anio) => {
      resultado.push({
        anio,
        totalEnAnio: conteoTotalPorAnio.get(anio) ?? consultas.length,
        consultas
      });
    });
    return resultado;
  }

  contarConsultasMedicas(): number {
    if (!this.paciente) return 0;
    return this.paciente.consultas.filter(
      c => (c.tipoRegistro || 'Consulta') === 'Consulta' || !!(c.notasClinicas && c.notasClinicas.trim())
    ).length;
  }

  contarNotasMedicas(): number {
    if (!this.paciente) return 0;
    return this.paciente.consultas.filter(
      c => c.tipoRegistro === 'Nota Médica' || this.extraerNotaSinCita(c).length > 0
    ).length;
  }

  contarRecetas(): number {
    if (!this.paciente) return 0;
    return this.paciente.consultas.filter(c => this.tieneReceta(c)).length;
  }

  contarCitasMedicas(): number {
    if (!this.paciente) return 0;
    return this.paciente.consultas.filter(c => this.extraerCitaMedica(c).length > 0).length;
  }

  contarPorTipo(tipo: string): number {
    if (!this.paciente) return 0;
    return this.paciente.consultas.filter(c => (c.tipoRegistro || 'Consulta') === tipo).length;
  }

  cambiarFiltroTipo(tipo: string) {
    this.filtroTipo = tipo;
    this.limiteVisible = 10;
    this.cdr.detectChanges();
  }

  obtenerTextoFormatoDoctor(c: Consulta): string {
    if (c.textoCompleto) return c.textoCompleto;
    const fecha = c.fechaConsulta ? c.fechaConsulta.slice(0, 10).split('-').reverse().join('-') : '';
    const cab = `   ${this.paciente?.nombreCompleto ?? ''}${this.paciente?.edad ?? ''} a${fecha}`;
    const sig = (c.tensionArterial || c.peso)
      ? `${c.tensionArterial ? 'Ta ' + c.tensionArterial : ''} ${c.peso ? 'Peso ' + c.peso : ''}`.trim()
      : '';
    return [cab, sig, c.medicamentos, c.notasClinicas].filter(Boolean).join('\n');
  }

  limpiarNombreArchivo(archivo?: string): string {
    if (!archivo) return '';
    return archivo.split('|')[0].trim().replace(/\.(docx|doc|odt)$/i, '');
  }

  trackByConsultaId(_index: number, item: Consulta): number {
    return item.id;
  }

  estaAbierta(id: number): boolean {
    return this.abiertas.has(id);
  }

  toggleConsulta(id: number) {
    if (this.abiertas.has(id)) {
      this.abiertas.delete(id);
    } else {
      this.abiertas.add(id);
    }
    this.cdr.detectChanges();
  }

  obtenerIniciales(nombre: string): string {
    if (!nombre) return 'P';
    const partes = nombre
      .replace(/^(Ma\.|J\.|M\.|María|Maria|José|Jose)\s+/i, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const origen = partes.length >= 2 ? partes : nombre.trim().split(/\s+/).filter(Boolean);
    if (origen.length === 0) return 'P';
    if (origen.length === 1) return origen[0].slice(0, 2).toUpperCase();
    return (origen[0][0] + origen[1][0]).toUpperCase();
  }

  regresar() {
    this.router.navigate(['/']);
  }

  abrirEditorTelefono() {
    if (!this.paciente) return;
    this.telefonoTemp = this.paciente.telefono ?? '';
    this.editandoTelefono = true;
    this.cdr.detectChanges();
  }

  cambiarCopiaPaciente(nuevaFuente: string) {
    if (!this.paciente) return;
    const p = this.paciente;
    this.svc.actualizarPaciente(p.id, {
      nombreCompleto: p.nombreCompleto,
      edad: p.edad,
      telefono: p.telefono,
      fechaNacimiento: p.fechaNacimiento,
      fuenteArchivo: nuevaFuente
    }).subscribe({
      next: () => {
        p.fuenteArchivo = nuevaFuente;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'No se pudo cambiar el apartado del paciente.';
        this.cdr.detectChanges();
      }
    });
  }

  guardarTelefono() {
    if (!this.paciente) return;
    const p = this.paciente;
    const limpio = this.telefonoTemp.trim();
    this.svc.actualizarPaciente(p.id, {
      nombreCompleto: p.nombreCompleto,
      edad: p.edad,
      telefono: limpio,
      fechaNacimiento: p.fechaNacimiento
    }).subscribe({
      next: () => {
        p.telefono = limpio || undefined;
        this.editandoTelefono = false;
        this.cdr.detectChanges();
      },
      error: e => {
        this.error = e.error?.detail || 'No se pudo actualizar el teléfono.';
        this.cdr.detectChanges();
      }
    });
  }

  copiarTexto(id: number, texto?: string) {
    if (!texto) return;
    navigator.clipboard.writeText(texto).then(() => {
      this.copiadoId = id;
      this.cdr.detectChanges();
      setTimeout(() => {
        if (this.copiadoId === id) {
          this.copiadoId = null;
          this.cdr.detectChanges();
        }
      }, 2000);
    });
  }
}
