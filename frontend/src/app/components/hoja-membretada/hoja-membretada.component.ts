import { Component, EventEmitter, Input, OnChanges, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ExpedientesService, Consulta, Paciente } from '../../services/expedientes.service';
import { PrintPdfService } from '../../services/print-pdf.service';

@Component({
  selector: 'app-hoja-membretada',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="composer-shell">
      <!-- ======================================================================= -->
      <!-- BARRA UNIFICADA E INTUITIVA (COMBINAR SECCIONES + GUARDAR + IMPRIMIR)   -->
      <!-- ======================================================================= -->
      <div class="smart-composer-bar no-print">
        <div class="composer-main-row">
          <!-- Bloques combinables dentro de la Hoja Membretada -->
          <div class="combinable-section">
            <span class="section-step-label">Incluir en la hoja (puedes combinar):</span>

            <div class="toggle-chips">
              <button
                type="button"
                class="toggle-chip"
                [class.active]="incluirReceta"
                (click)="alternarSeccion('receta')">
                <span class="chip-check">{{ incluirReceta ? '✓' : '+' }}</span>
                <span>Receta</span>
              </button>

              <button
                type="button"
                class="toggle-chip"
                [class.active]="incluirCita"
                (click)="alternarSeccion('cita')">
                <span class="chip-check">{{ incluirCita ? '✓' : '+' }}</span>
                <span>Cita médica</span>
              </button>

              <button
                type="button"
                class="toggle-chip"
                [class.active]="incluirNota"
                (click)="alternarSeccion('nota')">
                <span class="chip-check">{{ incluirNota ? '✓' : '+' }}</span>
                <span>Nota médica / Consulta</span>
              </button>

              <button
                type="button"
                class="toggle-chip"
                [class.active]="incluirEstudio"
                (click)="alternarSeccion('estudio')">
                <span class="chip-check">{{ incluirEstudio ? '✓' : '+' }}</span>
                <span>Estudio</span>
              </button>

              <button
                type="button"
                class="toggle-chip"
                [class.active]="incluirDiagnostico"
                (click)="alternarSeccion('diagnostico')">
                <span class="chip-check">{{ incluirDiagnostico ? '✓' : '+' }}</span>
                <span>Diagnóstico (IDx)</span>
              </button>

              <button
                type="button"
                class="toggle-chip informe-chip"
                [class.active]="incluirInforme"
                (click)="alternarSeccion('informe')">
                <span class="chip-check">{{ incluirInforme ? '✓' : '+' }}</span>
                <span>Informe médico</span>
              </button>

              <button
                type="button"
                class="toggle-chip membrete-blank-chip"
                [class.active]="modoSoloMembrete"
                (click)="activarSoloMembrete()">
                <span class="chip-check">{{ modoSoloMembrete ? '✓' : '📄' }}</span>
                <span>Solo hoja membretada</span>
              </button>
            </div>
          </div>

          <!-- Acciones derechas: Formato + Copia destino + Guardar + Imprimir + Cerrar -->
          <div class="composer-actions">
            <div class="copy-selector-pill" title="Modo de impresión">
              <mat-icon>aspect_ratio</mat-icon>
              <select [(ngModel)]="formatoHoja" [disabled]="modoSoloMembrete">
                <option value="recetario">Recetario (sin membrete ni fecha)</option>
                <option value="carta">Hoja carta (con membrete)</option>
              </select>
            </div>

            <div class="copy-selector-pill" *ngIf="!modoSoloMembrete" title="Apartado donde se guardará este registro">
              <mat-icon>folder_open</mat-icon>
              <select [ngModel]="fuenteArchivo" (ngModelChange)="seleccionarCopiaDestino($event)">
                <option value="formato carta copia 3.5.doc">Copia 3.5</option>
                <option value="formato carta copia 4.0.docx">Copia 4.0</option>
                <option value="formato carta copia 4.5.docx">Copia 4.5</option>
                <option value="formato carta copia 5.0.docx">Copia 5.0</option>
                <option value="informes médicos 2.doc">Informes médicos 2</option>
              </select>
            </div>

            <button
              *ngIf="!modoSoloMembrete"
              type="button"
              class="btn-composer-save"
              (click)="guardarEnExpediente()"
              [disabled]="guardando">
              <mat-icon>{{ guardando ? 'sync' : 'check' }}</mat-icon>
              <span>{{ guardando ? 'Guardando…' : 'Guardar en expediente' }}</span>
            </button>

            <button
              type="button"
              class="btn-composer-print"
              [class.btn-print-primary]="modoSoloMembrete"
              (click)="imprimirHoja()">
              <mat-icon>print</mat-icon>
              <span>{{ modoSoloMembrete ? 'Imprimir hoja membretada' : (formatoHoja === 'recetario' ? 'Imprimir receta' : 'Imprimir hoja') }}</span>
            </button>

            <button
              *ngIf="mostrarCerrar"
              type="button"
              class="btn-composer-close"
              (click)="cerrar.emit()"
              title="Cerrar editor y volver al historial">
              <mat-icon>close</mat-icon>
            </button>
          </div>
        </div>

        <!-- Barra inferior sutil de estado / confirmación -->
        <div class="composer-status-row">
          <div class="status-left">
            <span class="badge-resumen">{{ etiquetaCombinacionActual }}</span>
            <span class="status-text" *ngIf="pacienteIdSeleccionado">
              Vinculado a <strong>{{ nombrePaciente }} (#{{ pacienteIdSeleccionado }})</strong> · Destino: <strong>{{ limpiarNombreArchivo(fuenteArchivo) }}</strong>
            </span>
            <span class="status-text" *ngIf="!pacienteIdSeleccionado">
              Escribe el nombre del paciente en la hoja para vincularlo o crear su expediente en <strong>{{ limpiarNombreArchivo(fuenteArchivo) }}</strong>.
            </span>
          </div>

          <div class="status-right" *ngIf="mensajeGuardado">
            <span class="saved-pill">
              <mat-icon>check_circle</mat-icon>
              {{ mensajeGuardado }}
            </span>
            <button
              *ngIf="pacienteIdGuardado && !pacienteId"
              type="button"
              class="link-ver-exp"
              (click)="irAlExpediente(pacienteIdGuardado)">
              Abrir expediente →
            </button>
          </div>
        </div>
      </div>

      <!-- ======================================================================= -->
      <!-- HOJA MEMBRETADA / RECETARIO OFICIAL DEL DR. DAVID ANTONIO GAXIOLA       -->
      <!-- Se auto-acomoda dinámicamente al tamaño Recetario o Carta               -->
      <!-- ======================================================================= -->
      <div
        class="word-sheet"
        [class.formato-recetario]="formatoHoja === 'recetario'"
        [class.formato-carta]="formatoHoja === 'carta'"
        [class.compact-sheet]="cantidadSeccionesActivas >= 3"
        [class.recetario-denso]="formatoHoja === 'recetario' && totalLineasImprimibles >= 8"
        [class.recetario-muy-denso]="formatoHoja === 'recetario' && totalLineasImprimibles >= 13">

        <!-- AVISO SUTIL EN PANTALLA CUANDO ESTÁ EN MODO RECETARIO PREIMPRESO -->
        <div class="preprinted-hint no-print" *ngIf="formatoHoja === 'recetario'">
          <span>Modo Receta · <strong>Sin membrete y sin fecha</strong> al imprimir sobre su recetario preimpreso</span>
        </div>

        <!-- MARCA DE AGUA CENTRAL SUTIL (SOLO EN HOJAS CARTA CON MEMBRETE) -->
        <div class="gaxiola-watermark" *ngIf="formatoHoja === 'carta'" aria-hidden="true">
          <svg viewBox="0 0 200 200" width="250" height="250" xmlns="http://www.w3.org/2000/svg">
            <path d="M 124 184.7 A 88 88 0 1 0 88 187.2 C 98 188.5, 105 183, 103 172 L 99.5 157" fill="none" stroke="#0d2238" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
            <rect x="91" y="151.5" width="14.5" height="6.5" rx="2.5" transform="rotate(-10 98 155)" fill="#0d2238"/>
            <path d="M 69.9 167.6 A 74 74 0 1 1 130.1 167.6" fill="none" stroke="#d97236" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M 95 52 C 81 47, 65 54, 61 67 C 48 69, 42 83, 48 95 C 42 105, 48 120, 62 122 C 66 131, 80 132, 87 124" fill="none" stroke="#0d2238" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M 78 53 C 76 63, 82 69, 90 68" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
            <path d="M 61 67 C 68 72, 72 79, 67 86" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
            <path d="M 48 95 C 60 93, 70 97, 78 89" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
            <path d="M 65 95 C 64 105, 71 112, 81 110" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
            <path d="M 85 77 C 80 82, 82 91, 89 94" fill="none" stroke="#0d2238" stroke-width="4.8" stroke-linecap="round"/>
            <g fill="#d97236">
              <path transform="translate(104, 53) rotate(10) scale(0.9)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(106, 67) rotate(14) scale(0.95)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(104, 81) rotate(18)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(99, 95) rotate(20) scale(1.04)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(94, 109) rotate(14) scale(1.06)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(91, 124) rotate(4) scale(1.06)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              <path transform="translate(93, 139) rotate(-8) scale(1.02)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
            </g>
            <path fill="#0d2238" d="M 116 52 C 133 57, 143 74, 141 93 C 139 106, 131 115, 126 123 C 121 131, 117 140, 121 153 C 113 145, 109 134, 111 122 C 113 110, 120 100, 122 86 C 124 73, 121 61, 116 52 Z"/>
          </svg>
        </div>

        <!-- NUEVO MEMBRETE MODERNO AZUL MARINO Y COBRE (OCULTO EN MODO RECETA) -->
        <header
          class="gaxiola-letterhead"
          [class.no-print]="formatoHoja === 'recetario'"
          [class.membrete-guia]="formatoHoja === 'recetario'">
          <div class="gaxiola-crest">
            <svg viewBox="0 0 200 200" width="84" height="84" xmlns="http://www.w3.org/2000/svg">
              <!-- Anillo exterior azul marino con tallo medular continuo -->
              <path d="M 124 184.7 A 88 88 0 1 0 88 187.2 C 98 188.5, 105 183, 103 172 L 99.5 157" fill="none" stroke="#0d2238" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
              <rect x="91" y="151.5" width="14.5" height="6.5" rx="2.5" transform="rotate(-10 98 155)" fill="#0d2238"/>
              <!-- Anillo interior cobre -->
              <path d="M 69.9 167.6 A 74 74 0 1 1 130.1 167.6" fill="none" stroke="#d97236" stroke-width="5.5" stroke-linecap="round"/>
              <!-- Hemisferio cerebral izquierdo -->
              <path d="M 95 52 C 81 47, 65 54, 61 67 C 48 69, 42 83, 48 95 C 42 105, 48 120, 62 122 C 66 131, 80 132, 87 124" fill="none" stroke="#0d2238" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M 78 53 C 76 63, 82 69, 90 68" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
              <path d="M 61 67 C 68 72, 72 79, 67 86" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
              <path d="M 48 95 C 60 93, 70 97, 78 89" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
              <path d="M 65 95 C 64 105, 71 112, 81 110" fill="none" stroke="#0d2238" stroke-width="5" stroke-linecap="round"/>
              <path d="M 85 77 C 80 82, 82 91, 89 94" fill="none" stroke="#0d2238" stroke-width="4.8" stroke-linecap="round"/>
              <!-- Columna vertebral central en S (7 vértebras cobre) -->
              <g fill="#d97236">
                <path transform="translate(104, 53) rotate(10) scale(0.9)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(106, 67) rotate(14) scale(0.95)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(104, 81) rotate(18)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(99, 95) rotate(20) scale(1.04)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(94, 109) rotate(14) scale(1.06)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(91, 124) rotate(4) scale(1.06)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
                <path transform="translate(93, 139) rotate(-8) scale(1.02)" d="M -8 -4.2 L -11.5 -1.8 L -8 0.8 L -8 4.2 Q 0 5, 8 3.8 Q 10 0, 8 -3.8 Q 0 -5, -8 -4.2 Z"/>
              </g>
              <!-- Silueta posterior derecha azul marino -->
              <path fill="#0d2238" d="M 116 52 C 133 57, 143 74, 141 93 C 139 106, 131 115, 126 123 C 121 131, 117 140, 121 153 C 113 145, 109 134, 111 122 C 113 110, 120 100, 122 86 C 124 73, 121 61, 116 52 Z"/>
            </svg>
          </div>

          <div class="gaxiola-identity">
            <div class="lh-eyebrow">
              <span class="eyebrow-copper">ESPECIALISTA EN</span>&nbsp;<span class="eyebrow-slate">NEUROCIRUGÍA</span>
            </div>
            <div class="lh-dr-name">Dr. David Antonio Gaxiola Gaxiola</div>
            <div class="lh-institutions">
              Universidad Autónoma de Guadalajara &bull; Centro Médico Nacional del Noreste
            </div>
            <div class="lh-cert">
              Certificado por el Consejo Mexicano de Cirugía Neurológica No. 498
            </div>
          </div>

          <div class="gaxiola-credentials">
            <div class="cred-row"><span class="cred-lbl">CED. PROF.</span> <strong>1909265</strong></div>
            <div class="cred-row"><span class="cred-lbl">CED. ESP.</span> <strong>3270114</strong></div>
            <div class="cred-row"><span class="cred-lbl">CONSULTORIO</span> <strong>10-E</strong></div>
          </div>
        </header>

        <!-- =============================================================== -->
        <!-- CUERPO DINÁMICO DE LA HOJA (SE ACOMODA SEGÚN LO SELECCIONADO)    -->
        <!-- =============================================================== -->
        <div class="sheet-dynamic-body">

          <!-- MODO SOLO HOJA MEMBRETADA EN BLANCO -->
          <div class="blank-letterhead-notice no-print" *ngIf="modoSoloMembrete">
            <mat-icon>description</mat-icon>
            <div>
              <strong>Hoja membretada lista para imprimir</strong>
              <p>Al presionar <em>Imprimir hoja membretada</em> saldrá únicamente el nuevo membrete y el pie de página en tamaño Carta, con el espacio central completamente limpio.</p>
            </div>
          </div>

          <ng-container *ngIf="!modoSoloMembrete">

          <!-- CABECERA DEL PACIENTE (Modo Informe Médico Puro vs Modo Formato Carta Copia) -->
          <ng-container *ngIf="incluirInforme && !incluirReceta && !incluirCita && !incluirNota && !incluirEstudio; else cabeceraCartaEstandar">
            <div class="informe-fecha-derecha">
              <span>Irapuato, Gto., a </span>
              <input type="date" [(ngModel)]="fechaConsulta" class="w-input-inline no-print" />
              <span>{{ fechaFormateadaLarga }}</span>
            </div>

            <div class="informe-destinatario">A quien corresponda</div>

            <div class="informe-paciente-linea">
              <span>Informe Médico del paciente: </span>
              <div class="paciente-autocomplete-wrap inline-wrap">
                <input
                  type="text"
                  [(ngModel)]="nombrePaciente"
                  (ngModelChange)="alEscribirNombre($event)"
                  placeholder="NOMBRE COMPLETO DEL PACIENTE"
                  class="w-input-informe-pac no-print"
                  autocomplete="off"
                />
                <span class="only-print w-informe-pac-impreso">{{ nombrePaciente.trim() }}</span>
                <div class="sugerencias-dropdown no-print" *ngIf="mostrarSugerencias && sugerenciasPacientes.length > 0">
                  <button
                    type="button"
                    class="sug-item"
                    *ngFor="let s of sugerenciasPacientes"
                    (click)="seleccionarPacienteExistente(s)">
                    <span class="sug-name">{{ s.nombreCompleto }}</span>
                    <span class="sug-meta">{{ s.totalConsultas }} registro(s)</span>
                  </button>
                </div>
              </div>
            </div>
          </ng-container>

          <ng-template #cabeceraCartaEstandar>
            <!-- Renglón 1: Nombre (Bold Italic) + Edad + "a" + Fecha DD-MM-YYYY -->
            <div class="carta-row-cabecera">
              <div class="paciente-autocomplete-wrap">
                <input
                  type="text"
                  [(ngModel)]="nombrePaciente"
                  (ngModelChange)="alEscribirNombre($event)"
                  (focus)="mostrarSugerencias = sugerenciasPacientes.length > 0"
                  placeholder="Nombre y Apellidos del Paciente"
                  class="w-input-header w-nombre no-print"
                  autocomplete="off"
                />
                <span class="only-print w-nombre-impreso">{{ nombrePaciente.trim() }}</span>
                <div class="sugerencias-dropdown no-print" *ngIf="mostrarSugerencias && sugerenciasPacientes.length > 0">
                  <div class="sug-title">Seleccionar paciente existente:</div>
                  <button
                    type="button"
                    class="sug-item"
                    *ngFor="let s of sugerenciasPacientes"
                    (click)="seleccionarPacienteExistente(s)">
                    <span class="sug-name">{{ s.nombreCompleto }}</span>
                    <span class="sug-meta">
                      {{ s.edad ? s.edad + ' a' : '' }} · {{ s.totalConsultas }} consulta(s)
                    </span>
                  </button>
                </div>
              </div>

              <div class="w-edad-group" [class.no-print]="!edad">
                <input type="number" [(ngModel)]="edad" placeholder="Edad" class="w-input-header w-edad no-print" />
                <span class="w-a-label no-print">a</span>
                <span class="only-print w-edad-impresa" *ngIf="edad">{{ edad }} a</span>
              </div>

              <div class="w-fecha-group" [class.fecha-oculta-recetario]="formatoHoja === 'recetario'">
                <input type="date" [(ngModel)]="fechaConsulta" class="w-input-header w-fecha no-print" title="Fecha para el expediente" />
                <span class="only-print w-fecha-impresa" *ngIf="formatoHoja !== 'recetario'">{{ fechaDdMmYyyy }}</span>
              </div>
            </div>

            <!-- Renglón 2: Signos Vitales (Ta 125/80   Peso 67.2 kg) -->
            <div class="carta-row-vitales" [class.no-print]="!tensionArterial.trim() && !peso.trim()">
              <div class="w-vital-pair" [class.no-print]="!tensionArterial.trim()">
                <span>Ta</span>
                <input type="text" [(ngModel)]="tensionArterial" placeholder="120/80" class="w-input-vital no-print" />
                <span class="only-print w-vital-impreso">{{ tensionArterial.trim() }}</span>
              </div>
              <div class="w-vital-pair" [class.no-print]="!peso.trim()">
                <span>Peso</span>
                <input type="text" [(ngModel)]="peso" placeholder="70 kg" class="w-input-vital no-print" />
                <span class="only-print w-vital-impreso">{{ pesoImpreso }}</span>
              </div>
            </div>
          </ng-template>

          <!-- ============================================================= -->
          <!-- SECCIÓN 1: RECETA MÉDICA (MEDICAMENTOS 1.-, 2.-)              -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirReceta" [class.no-print]="!tieneRecetaImprimible">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">RECETA MÉDICA (MEDICAMENTOS E INDICACIONES)</span>
              <button type="button" class="btn-add-med" (click)="insertarRenglonMedicamento()">
                + Agregar medicamento ({{ siguienteNumeroMedicamento }}.-)
              </button>
            </div>

            <textarea
              [(ngModel)]="textoReceta"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoReceta, formatoHoja === 'recetario' ? 3 : 4)"
              placeholder="1.- MEDICAMENTO tabletas XX mg: tomar 1 tableta cada 24 hr en la noche sin suspender&#10;2.- ...">
            </textarea>
            <div class="only-print-block w-print-body w-print-receta" *ngIf="tieneRecetaImprimible">{{ textoReceta.trim() }}</div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 2: CITA MÉDICA / PRÓXIMO SEGUIMIENTO (SEPARADA)       -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirCita" [class.no-print]="!textoCitaMedica.trim()">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">CITA MÉDICA / PRÓXIMO CONTROL</span>
              <div class="quick-cita-pills">
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita en 1 mes')">1 mes</button>
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita en 2 meses')">2 meses</button>
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita en 3 meses')">3 meses</button>
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita en 6 meses')">6 meses</button>
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita con estudios')">Con estudios</button>
                <button type="button" class="q-cita-btn" (click)="seleccionarCitaRapida('Cita abierta')">Abierta</button>
              </div>
            </div>

            <input
              type="text"
              [(ngModel)]="textoCitaMedica"
              class="w-input-cita no-print"
              placeholder="Ej. Cita en 1 mes / Cita en 2 meses con resultados de resonancia..."
            />
            <div class="only-print-block w-print-cita" *ngIf="textoCitaMedica.trim()">
              {{ textoCitaMedica.trim() }}
            </div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 3: SOLICITUD DE ESTUDIO (TAC, RMN, RX, LABS)          -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirEstudio" [class.no-print]="!tieneEstudioImprimible">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">SOLICITUD DE ESTUDIO</span>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(tieneRecetaImprimible || textoCitaMedica.trim()) && tieneEstudioImprimible">
              ESTUDIO SOLICITADO:
            </div>
            <textarea
              [(ngModel)]="textoEstudio"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoEstudio, 3)"
              placeholder="Favor de realizar:&#10;TOMOGRAFIA AXIAL COMPUTARIZADA DE CRANEO simple y contrastada">
            </textarea>
            <div class="only-print-block w-print-body w-print-receta" *ngIf="tieneEstudioImprimible">{{ textoEstudio.trim() }}</div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 4: NOTA MÉDICA / CONSULTA CLÍNICA                     -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirNota" [class.no-print]="!imprimirNotaEnHoja || !textoNotaMedica.trim()">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">NOTA MÉDICA / EVOLUCIÓN (APP, PA, EF, PLAN)</span>
              <label class="print-toggle-label" title="Elige si esta nota médica también se imprime en la hoja membretada o solo se guarda en el expediente">
                <input type="checkbox" [(ngModel)]="imprimirNotaEnHoja" />
                <span>Imprimir en la hoja membretada</span>
              </label>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(tieneRecetaImprimible || textoCitaMedica.trim() || tieneEstudioImprimible) && textoNotaMedica.trim()">
              NOTA MÉDICA / EVOLUCIÓN:
            </div>
            <textarea
              [(ngModel)]="textoNotaMedica"
              (ngModelChange)="alCambiarNota()"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoNotaMedica, formatoHoja === 'recetario' ? 3 : 4)"
              placeholder="Paciente acude a valoración neurológica... (APP, PA, EF, evolución clínica, PLAN)">
            </textarea>
            <div class="only-print-block w-print-body" *ngIf="imprimirNotaEnHoja && textoNotaMedica.trim()">{{ textoNotaMedica.trim() }}</div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 5: DIAGNÓSTICO CLÍNICO (IDx)                          -->
          <!-- ============================================================= -->
          <div class="sheet-section-block dx-inline-block" *ngIf="incluirDiagnostico" [class.no-print]="!diagnostico.trim()">
            <span class="formal-dx-label">DIAGNÓSTICO (IDx):</span>
            <input
              type="text"
              [(ngModel)]="diagnostico"
              placeholder="Ej. Dolor neuropático de columna / Deterioro cognitivo..."
              class="formal-dx-input no-print"
            />
            <span class="only-print formal-dx-print">{{ diagnostico }}</span>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 6: INFORME MÉDICO EXTENSO                             -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirInforme" [class.no-print]="!textoInforme.trim()">
            <div class="sheet-section-toolbar no-print" *ngIf="incluirReceta || incluirCita || incluirNota || incluirEstudio">
              <span class="sec-tag">INFORME MÉDICO</span>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(tieneRecetaImprimible || textoCitaMedica.trim() || (imprimirNotaEnHoja && textoNotaMedica.trim()) || tieneEstudioImprimible) && textoInforme.trim()">
              INFORME MÉDICO:
            </div>
            <textarea
              [(ngModel)]="textoInforme"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoInforme, formatoHoja === 'recetario' ? 4 : 7)"
              placeholder="Se trata de paciente masculino/femenino de XX años de edad, quien...&#10;&#10;Sin más por el momento, quedo a sus órdenes para cualquier duda o aclaración.">
            </textarea>
            <div class="only-print-block w-print-informe" *ngIf="textoInforme.trim()">{{ textoInforme.trim() }}</div>
          </div>

          </ng-container>
        </div>

        <!-- NUEVO PIE DE PÁGINA MEMBRETADO (OCULTO EN MODO RECETA) -->
        <footer
          class="gaxiola-footer"
          [class.no-print]="formatoHoja === 'recetario'"
          [class.membrete-guia]="formatoHoja === 'recetario'">
          <div class="lh-signature-zone" *ngIf="!modoSoloMembrete">
            <div class="w-atentamente">A T E N T A M E N T E</div>
            <div class="lh-sig-line"></div>
            <div class="w-firma-nombre">Dr. David Antonio Gaxiola Gaxiola</div>
            <div class="lh-firma-sub">Neurocirujano</div>
          </div>

          <div class="lh-footer-bar">
            <span class="lh-addr-main">
              Av. Reforma No. 56, 10° Piso, Consultorio 10-E &nbsp;·&nbsp; Fracc. Gámez &nbsp;·&nbsp; Irapuato, Gto.
            </span>
            <span class="lh-addr-tel">
              Tel. (462) 624 4355
            </span>
          </div>
        </footer>

      </div>
    </div>
  `,
  styles: [`
    .composer-shell {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
    }

    /* ========================================================================= */
    /* BARRA UNIFICADA E INTUITIVA DE COMPOSICIÓN                                */
    /* ========================================================================= */
    .smart-composer-bar {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
      min-width: 0;
      max-width: 100%;
    }

    .composer-main-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      min-width: 0;
      max-width: 100%;
    }

    .combinable-section {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      min-width: 0;
      max-width: 100%;
    }

    .section-step-label {
      font-size: 11px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-right: 2px;
    }

    .toggle-chips {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      min-width: 0;
      max-width: 100%;
    }

    .toggle-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      color: #334155;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s ease;
      user-select: none;
    }
    .toggle-chip:hover:not(.active) {
      background: #f1f5f9;
      border-color: #94a3b8;
      color: #0f172a;
    }
    .toggle-chip.active {
      background: #11695b;
      border-color: #11695b;
      color: #ffffff;
      box-shadow: 0 1px 4px rgba(17, 105, 91, 0.25);
    }
    .chip-check {
      font-weight: 800;
      font-size: 11px;
      line-height: 1;
    }

    .composer-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-left: auto;
    }

    .copy-selector-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 12px;
      color: #334155;
    }
    .copy-selector-pill mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
      color: #64748b;
    }
    .copy-selector-pill select {
      border: none;
      background: transparent;
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      outline: none;
      cursor: pointer;
    }

    .btn-composer-save {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #11695b;
      border: 1px solid #11695b;
      color: #ffffff;
      padding: 7px 15px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
      white-space: nowrap;
    }
    .btn-composer-save:hover:not(:disabled) {
      background: #0d5449;
    }
    .btn-composer-save mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .btn-composer-print {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 7px 14px;
      border-radius: 999px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
      white-space: nowrap;
    }
    .btn-composer-print:hover {
      background: #f8fafc;
      border-color: #94a3b8;
    }
    .btn-composer-print mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #334155;
    }

    .btn-composer-close {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #475569;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn-composer-close:hover {
      background: #f1f5f9;
      color: #0f172a;
    }
    .btn-composer-close mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    /* Fila inferior de resumen de combinación */
    .composer-status-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 10px;
      border-top: 1px solid #f1f5f9;
      font-size: 12px;
      color: #64748b;
    }
    .status-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .badge-resumen {
      background: #f1f5f9;
      color: #334155;
      font-size: 10.5px;
      font-weight: 800;
      padding: 2.5px 9px;
      border-radius: 999px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }
    .status-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .saved-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #166534;
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 600;
    }
    .saved-pill mat-icon {
      font-size: 14px;
      width: 14px;
      height: 14px;
    }
    .link-ver-exp {
      background: transparent;
      border: none;
      color: #11695b;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      text-decoration: underline;
    }

    /* ========================================================================= */
    /* HOJA MEMBRETADA / RECETARIO OFICIAL DEL DR. GAXIOLA (NUEVO DISEÑO)        */
    /* ========================================================================= */
    .membrete-blank-chip {
      border-style: dashed;
      border-color: #94a3b8;
    }
    .btn-print-primary {
      background: #11695b !important;
      border-color: #11695b !important;
      color: #ffffff !important;
    }
    .btn-print-primary mat-icon {
      color: #ffffff !important;
    }

    .word-sheet {
      position: relative;
      overflow: hidden;
      background: #ffffff;
      max-width: 850px;
      width: 100%;
      min-height: 940px;
      margin: 0 auto;
      padding: clamp(22px, 3.5vw, 36px) clamp(20px, 4vw, 44px) 26px;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      box-shadow: 0 10px 28px -8px rgba(15, 23, 42, 0.12);
      color: #0f172a;
      font-family: Arial, Helvetica, sans-serif;
      display: flex;
      flex-direction: column;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    /* Marca de agua central sutil en hojas Carta con membrete */
    .gaxiola-watermark {
      position: absolute;
      top: 52%;
      left: 50%;
      transform: translate(-50%, -50%);
      opacity: 0.038;
      pointer-events: none;
      user-select: none;
      z-index: 0;
    }

    /* Vista previa en pantalla proporcional al Recetario horizontal (21.5 x 14 cm) */
    .word-sheet.formato-recetario {
      max-width: 816px;
      min-height: 520px;
      padding: clamp(14px, 2vw, 20px) clamp(18px, 3.5vw, 38px) 16px;
    }
    .preprinted-hint {
      text-align: center;
      font-family: 'Inter', sans-serif;
      font-size: 11px;
      color: #0f766e;
      background: #f0fdf9;
      border: 1px dashed #99f6e4;
      border-radius: 999px;
      padding: 3px 12px;
      margin: 0 auto 8px;
      width: fit-content;
      max-width: 100%;
    }
    .membrete-guia {
      opacity: 0.28;
      pointer-events: none;
      user-select: none;
    }
    .word-sheet.formato-recetario .gaxiola-letterhead {
      padding-bottom: 6px;
      margin-bottom: 10px;
    }
    .word-sheet.formato-recetario .gaxiola-crest svg {
      width: 60px;
      height: 60px;
    }
    .word-sheet.formato-recetario .lh-dr-name {
      font-size: 13.5pt;
    }
    .word-sheet.formato-recetario .sheet-dynamic-body {
      gap: 7px;
    }

    /* Nuevo Membrete Moderno Azul Marino (#0d2238) + Cobre (#d97236) */
    .gaxiola-letterhead {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .gaxiola-crest {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .gaxiola-identity {
      flex: 1;
      min-width: 0;
      text-align: left;
      line-height: 1.3;
    }
    .lh-eyebrow {
      font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif;
      font-size: 9.2pt;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      margin-bottom: 3px;
    }
    .eyebrow-copper {
      color: #cf723c;
    }
    .eyebrow-slate {
      color: #556270;
    }
    .lh-dr-name {
      font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif;
      font-size: clamp(14.5pt, 2.3vw, 18.5pt);
      font-weight: 800;
      color: #0d1f36;
      letter-spacing: -0.02em;
      line-height: 1.15;
      margin-bottom: 4px;
    }
    .lh-institutions {
      font-family: 'Inter', Arial, sans-serif;
      font-size: 9pt;
      font-weight: 400;
      color: #1e293b;
    }
    .lh-cert {
      font-family: 'Inter', Arial, sans-serif;
      font-size: 9pt;
      font-weight: 400;
      color: #1e293b;
      margin-top: 1px;
    }
    .gaxiola-credentials {
      border-left: 1.5px solid #475569;
      padding: 2px 0 2px 16px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 4px;
      flex-shrink: 0;
      text-align: left;
    }
    .cred-row {
      font-family: 'Inter', Arial, sans-serif;
      font-size: 9pt;
      color: #0d1f36;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      white-space: nowrap;
    }
    .cred-row strong {
      font-weight: 800;
      color: #0d1f36;
      font-variant-numeric: tabular-nums;
    }
    .cred-lbl {
      font-size: 8.5pt;
      font-weight: 500;
      letter-spacing: 0.03em;
      color: #1e293b;
    }

    .blank-letterhead-notice {
      margin: auto;
      max-width: 440px;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 12px;
      padding: 16px 18px;
      font-family: 'Inter', sans-serif;
      color: #475569;
    }
    .blank-letterhead-notice mat-icon {
      color: #11695b;
      flex-shrink: 0;
    }
    .blank-letterhead-notice strong {
      display: block;
      color: #0f172a;
      font-size: 13.5px;
      margin-bottom: 4px;
    }
    .blank-letterhead-notice p {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.45;
    }

    /* Cuerpo Dinámico que acomoda las secciones combinadas */
    .sheet-dynamic-body {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 11px;
      flex: 1 1 auto;
    }
    .word-sheet.compact-sheet .sheet-dynamic-body {
      gap: 8px;
    }

    /* Cabecera de paciente en Formato Carta Copia */
    .carta-row-cabecera {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px 14px;
      padding-bottom: 4px;
      border-bottom: 1px dashed #cbd5e1;
    }
    .paciente-autocomplete-wrap {
      position: relative;
      flex: 1 1 220px;
      min-width: 0;
    }
    .inline-wrap {
      display: inline-block;
      width: min(100%, 360px);
    }
    .w-input-header {
      border: none;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 11pt;
      font-weight: 700;
      font-style: italic;
      color: #000000;
      padding: 2px 4px;
      outline: none;
      background: transparent;
      max-width: 100%;
    }
    .w-input-header:focus {
      background: #f8fafc;
      border-bottom: 1px solid #11695b;
    }
    .w-nombre { width: 100%; }
    .w-nombre-impreso { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; color: #000; }
    .w-informe-pac-impreso { font-family: Arial, sans-serif; font-size: 10pt; font-weight: 700; font-style: italic; color: #000; }
    .w-edad-group { display: flex; align-items: baseline; gap: 4px; flex-shrink: 0; }
    .w-edad { width: 48px; text-align: right; }
    .w-a-label { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; }
    .w-edad-impresa { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; color: #000; }
    .w-fecha-group { flex-shrink: 0; }
    .w-fecha { width: 140px; }
    .w-fecha-impresa { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; }
    .w-vital-impreso { font-family: Arial, sans-serif; font-size: 10.5pt; color: #000; }

    /* Signos vitales (Ta y Peso) */
    .carta-row-vitales {
      display: flex;
      justify-content: flex-end;
      flex-wrap: wrap;
      gap: 10px 22px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
    }
    .w-vital-pair {
      display: flex;
      align-items: baseline;
      gap: 6px;
    }
    .w-input-vital {
      border: none;
      border-bottom: 1px dashed #94a3b8;
      width: 82px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      color: #000000;
      padding: 1px 4px;
      outline: none;
    }

    /* Bloques combinables dentro de la Hoja */
    .sheet-section-block {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .sheet-section-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      padding: 4px 0;
      border-bottom: 1px solid #e2e8f0;
      font-family: 'Inter', sans-serif;
    }
    .sec-tag {
      font-size: 10px;
      font-weight: 700;
      color: #000000;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .btn-add-med {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 9px;
      border-radius: 999px;
      cursor: pointer;
    }
    .btn-add-med:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
    }

    /* Atajos rápidos de Cita Médica */
    .quick-cita-pills {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
    }
    .q-cita-btn {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #334155;
      font-size: 10.5px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      cursor: pointer;
      transition: all 0.12s;
    }
    .q-cita-btn:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
      color: #0f172a;
    }

    .w-input-cita {
      width: 100%;
      border: 1px dashed #cbd5e1;
      border-radius: 6px;
      padding: 7px 10px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      outline: none;
      background: #ffffff;
    }
    .w-input-cita:focus {
      border-color: #11695b;
      background: #fcfdfd;
    }
    .w-print-cita {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      margin-top: 2px;
    }

    .print-toggle-label {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
      user-select: none;
    }
    .print-toggle-label input {
      accent-color: #11695b;
      cursor: pointer;
    }

    .w-textarea-auto {
      width: 100%;
      border: 1px dashed #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      line-height: 1.48;
      color: #000000;
      resize: vertical;
      outline: none;
      background: #ffffff;
    }
    .w-textarea-auto:focus {
      border-color: #11695b;
      background: #fcfdfd;
    }

    /* Diagnóstico (IDx) inline en la hoja */
    .dx-inline-block {
      flex-direction: row;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 6px;
      border-top: 1px dotted #cbd5e1;
    }
    .formal-dx-label {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      font-weight: 700;
      color: #000000;
    }
    .formal-dx-input {
      flex: 1;
      min-width: 220px;
      border: none;
      border-bottom: 1px dashed #94a3b8;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      padding: 2px 4px;
      outline: none;
    }
    .formal-dx-print {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
    }

    .formal-section-heading {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9.5pt;
      font-weight: 700;
      color: #000000;
      text-decoration: underline;
      margin-bottom: 2px;
    }

    .only-print { display: none; }
    .only-print-block { display: none; }

    .w-print-body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      line-height: 1.45;
      white-space: pre-wrap;
      text-align: justify;
      color: #000000;
    }
    .w-print-receta {
      text-align: left;
    }
    .w-print-informe {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      line-height: 1.5;
      white-space: pre-wrap;
      text-align: justify;
      color: #000000;
    }

    /* Autocomplete dropdown */
    .sugerencias-dropdown {
      position: absolute;
      top: 100%; left: 0; right: 0;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.15);
      z-index: 30;
      max-height: 220px;
      overflow-y: auto;
      margin-top: 4px;
    }
    .sug-title {
      font-size: 11px; font-weight: 700; color: #64748b;
      padding: 6px 12px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
    }
    .sug-item {
      width: 100%; border: none; background: transparent;
      padding: 8px 12px; text-align: left; cursor: pointer;
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 1px solid #f1f5f9; font-family: 'Inter', sans-serif;
    }
    .sug-item:hover { background: #f0fdf9; }
    .sug-name { font-size: 13px; font-weight: 700; color: #0f172a; }
    .sug-meta { font-size: 11.5px; color: #0f766e; font-weight: 600; }

    /* Cabecera de Informe Médico */
    .informe-fecha-derecha {
      text-align: right;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      margin: 6px 0 12px;
    }
    .w-input-inline {
      border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 6px; margin-right: 6px; font-size: 11px;
    }
    .informe-destinatario {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      margin-bottom: 10px;
    }
    .informe-paciente-linea {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      margin-bottom: 12px;
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 6px;
    }
    .w-input-informe-pac {
      border: none;
      border-bottom: 1px dashed #94a3b8;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      font-weight: 700;
      font-style: italic;
      color: #000000;
      width: 100%;
      max-width: 360px;
      padding: 2px 4px;
      outline: none;
    }

    /* Nuevo Pie de Página Oficial Armonizado (Azul Marino + Acento Cobre) */
    .gaxiola-footer {
      position: relative;
      z-index: 1;
      margin-top: auto;
      padding-top: 22px;
      text-align: center;
      color: #0d1f36;
      width: 100%;
    }
    .lh-signature-zone {
      margin-bottom: 14px;
    }
    .w-atentamente {
      font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif;
      font-size: 8.5pt;
      font-weight: 700;
      letter-spacing: 0.18em;
      color: #556270;
      margin-bottom: 30px;
    }
    .lh-sig-line {
      width: 220px;
      border-top: 1.5px solid #475569;
      margin: 0 auto 6px;
    }
    .w-firma-nombre {
      font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif;
      font-size: 10.5pt;
      font-weight: 800;
      color: #0d1f36;
    }
    .lh-firma-sub {
      font-family: 'Inter', Arial, sans-serif;
      font-size: 8pt;
      font-weight: 600;
      color: #cf723c;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin-top: 1px;
    }
    .lh-footer-bar {
      position: relative;
      border-top: 1.5px solid #cbd5e1;
      padding-top: 9px;
      margin-top: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 6px 16px;
      font-family: 'Inter', Arial, sans-serif;
      font-size: 8.5pt;
      color: #1e293b;
    }
    .lh-footer-bar::before {
      content: '';
      position: absolute;
      left: 0;
      top: -1.5px;
      width: 72px;
      height: 2px;
      background: #d97236;
    }
    .lh-addr-main {
      font-weight: 500;
    }
    .lh-addr-tel {
      font-weight: 800;
      color: #0d1f36;
      letter-spacing: 0.02em;
    }

    @media screen and (max-width: 768px) {
      .smart-composer-bar {
        padding: 12px 14px;
      }
      .combinable-section {
        width: 100%;
      }
      .toggle-chips {
        width: 100%;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 4px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
      }
      .toggle-chips::-webkit-scrollbar {
        display: none;
      }
      .toggle-chip {
        flex-shrink: 0;
        white-space: nowrap;
      }
      .composer-actions {
        width: 100%;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .copy-selector-pill {
        flex: 1 1 100%;
        justify-content: space-between;
        padding: 7px 12px;
      }
      .copy-selector-pill select {
        flex: 1;
      }
      .btn-composer-save,
      .btn-composer-print {
        flex: 1 1 auto;
        justify-content: center;
        padding: 9px 12px;
      }
      .word-sheet {
        min-height: auto;
        padding: 18px 14px 22px;
      }
    }

    @media screen and (max-width: 600px) {
      .gaxiola-letterhead {
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 8px;
      }
      .gaxiola-identity {
        text-align: center;
      }
      .gaxiola-credentials {
        border-left: none;
        border-top: 1px solid #cbd5e1;
        padding-left: 0;
        padding-top: 6px;
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: center;
        gap: 10px;
      }
      .lh-dr-name {
        font-size: 13pt;
      }
      .carta-row-cabecera {
        gap: 8px;
      }
      .paciente-autocomplete-wrap {
        flex: 1 1 100%;
      }
      .carta-row-vitales {
        justify-content: space-between;
      }
      .quick-cita-pills {
        width: 100%;
        flex-wrap: nowrap;
        overflow-x: auto;
        padding-bottom: 2px;
        -webkit-overflow-scrolling: touch;
      }
      .q-cita-btn {
        flex-shrink: 0;
        white-space: nowrap;
      }
      .w-atentamente {
        margin-bottom: 20px;
      }
    }

    @media print {
      .no-print { display: none !important; }
      .only-print { display: inline !important; }
      .only-print-block { display: block !important; }
      .composer-shell {
        display: block !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .carta-row-cabecera, .dx-inline-block {
        border: none !important;
      }
    }
  `]
})
export class HojaMembretadaComponent implements OnInit, OnChanges {
  @Input() pacienteId?: number;
  @Input() nombreInicial = '';
  @Input() edadInicial?: number;
  @Input() telefonoInicial?: string;
  @Input() fuenteInicial = 'formato carta copia 5.0.docx';
  @Input() tipoInicial?: 'Consulta' | 'Nota Médica' | 'Receta' | 'Estudio' | 'Informe Médico' | 'Solo Membrete';
  @Input() consultaInicial: Consulta | null = null;
  @Input() mostrarCerrar = false;

  @Output() guardado = new EventEmitter<{ id: number; pacienteId: number; nombreCompleto: string }>();
  @Output() cerrar = new EventEmitter<void>();

  // Receta va en tamaño Recetario (sin membrete y sin fecha); todos los demás en Carta con membrete
  formatoHoja: 'recetario' | 'carta' = 'recetario';
  modoSoloMembrete = false;

  // Secciones independientes y combinables dentro de la Hoja Membretada
  incluirReceta = true;
  incluirCita = true;
  incluirNota = true;
  incluirEstudio = false;
  incluirDiagnostico = true;
  incluirInforme = false;
  imprimirNotaEnHoja = false;

  // Campos de la Hoja Membretada
  pacienteIdSeleccionado?: number;
  pacienteIdGuardado?: number;
  nombrePaciente = '';
  edad?: number;
  fechaConsulta = new Date().toISOString().slice(0, 10);
  tensionArterial = '';
  peso = '';
  textoReceta = '1.- ';
  textoCitaMedica = '';
  textoNotaMedica = '';
  textoEstudio = '';
  diagnostico = '';
  textoInforme = '';
  fuenteArchivo = 'formato carta copia 5.0.docx';

  sugerenciasPacientes: Paciente[] = [];
  mostrarSugerencias = false;
  guardando = false;
  mensajeGuardado = '';

  constructor(
    private svc: ExpedientesService,
    private printPdf: PrintPdfService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.sincronizarInputs();
  }

  ngOnChanges() {
    this.sincronizarInputs();
  }

  /**
   * Separa automáticamente la Cita Médica (ej. "Cita en 2 meses") de la Nota Médica
   * cuando viene del formato original del Dr. Gaxiola: "Cita en 2 meses (APP..., PA...)"
   */
  private separarCitaYNota(notasRaw?: string): { cita: string; nota: string } {
    if (!notasRaw || !notasRaw.trim()) return { cita: '', nota: '' };
    const texto = notasRaw.trim();

    // Caso 1: "Cita en X meses (Nota médica..." con o sin paréntesis de cierre
    const mParentesis = texto.match(/^(Cita[^(\n]{0,75}?)\s*\(([\s\S]*)$/i);
    if (mParentesis) {
      return {
        cita: mParentesis[1].trim(),
        nota: mParentesis[2].replace(/\)\s*$/, '').trim()
      };
    }

    // Caso 2: Empieza con "Cita..." seguido de punto o salto de línea
    const mPunto = texto.match(/^(Cita[^.\n]{0,65})(?:[.\n]+\s*([\s\S]*))?$/i);
    if (mPunto) {
      return {
        cita: mPunto[1].trim(),
        nota: (mPunto[2] ?? '').trim()
      };
    }

    return { cita: '', nota: texto };
  }

  private sincronizarInputs() {
    this.modoSoloMembrete = false;
    if (this.pacienteId) this.pacienteIdSeleccionado = this.pacienteId;
    if (this.nombreInicial) this.nombrePaciente = this.nombreInicial;
    if (this.edadInicial !== undefined) this.edad = this.edadInicial;
    if (this.fuenteInicial) {
      this.fuenteArchivo = this.fuenteInicial.split('|')[0].trim();
    }

    if (this.tipoInicial === 'Solo Membrete') {
      this.activarSoloMembrete();
      return;
    }

    if (this.consultaInicial) {
      const c = this.consultaInicial;
      this.fechaConsulta = c.fechaConsulta ? c.fechaConsulta.slice(0, 10) : this.fechaConsulta;
      this.tensionArterial = c.tensionArterial ?? '';
      this.peso = c.peso ?? '';
      this.diagnostico = c.diagnostico ?? '';
      if (c.fuenteArchivo) {
        this.fuenteArchivo = c.fuenteArchivo.split('|')[0].trim();
      }

      const esInforme = c.tipoRegistro === 'Informe Médico' || this.fuenteArchivo === 'informes médicos 2.doc';
      const esEstudio = c.tipoRegistro === 'Estudio' || (c.notasClinicas ?? '').includes('Favor de realizar:');

      if (esInforme) {
        this.incluirInforme = true;
        this.incluirReceta = false;
        this.incluirCita = false;
        this.incluirNota = false;
        this.incluirEstudio = false;
        this.incluirDiagnostico = !!this.diagnostico;
        this.textoInforme = c.notasClinicas || c.textoCompleto || '';
      } else {
        this.incluirInforme = false;
        this.textoReceta = c.medicamentos ?? '';
        this.incluirReceta = !!this.textoReceta.trim() || c.tipoRegistro === 'Receta';

        if (esEstudio) {
          this.incluirEstudio = true;
          this.textoEstudio = c.notasClinicas || c.textoCompleto || 'Favor de realizar:\n';
          this.textoCitaMedica = '';
          this.textoNotaMedica = '';
          this.incluirCita = false;
          this.incluirNota = false;
        } else {
          this.incluirEstudio = false;
          this.textoEstudio = '';
          const separado = this.separarCitaYNota(c.notasClinicas);
          this.textoCitaMedica = separado.cita;
          this.textoNotaMedica = separado.nota;
          this.incluirCita = !!this.textoCitaMedica;
          this.incluirNota = !!this.textoNotaMedica || c.tipoRegistro === 'Nota Médica';
          this.imprimirNotaEnHoja = !this.incluirReceta;
        }

        if (!this.incluirReceta && !this.incluirCita && !this.incluirNota && !this.incluirEstudio) {
          this.incluirReceta = true;
          this.incluirCita = true;
        }
        this.incluirDiagnostico = !!this.diagnostico.trim();
      }
    } else {
      // Nuevo registro limpio para este paciente
      this.tensionArterial = '';
      this.peso = '';
      this.diagnostico = '';
      this.textoCitaMedica = 'Cita en 1 mes';
      this.textoNotaMedica = '';
      this.textoEstudio = '';

      if (this.tipoInicial === 'Informe Médico' || this.fuenteArchivo === 'informes médicos 2.doc') {
        this.incluirInforme = true;
        this.incluirReceta = false;
        this.incluirCita = false;
        this.incluirNota = false;
        this.incluirEstudio = false;
        this.incluirDiagnostico = false;
        this.fuenteArchivo = 'informes médicos 2.doc';
        const edadTxt = this.edad ? `de ${this.edad} años de edad, ` : '';
        this.textoInforme = `Se trata de paciente ${edadTxt}quien acude a consulta de Neurocirugía.\n\nSin más por el momento, quedo a sus órdenes para cualquier duda o aclaración.`;
      } else if (this.tipoInicial === 'Estudio') {
        this.incluirEstudio = true;
        this.incluirReceta = false;
        this.incluirCita = false;
        this.incluirNota = false;
        this.incluirDiagnostico = true;
        this.incluirInforme = false;
        this.textoEstudio = 'Favor de realizar:\n';
      } else if (this.tipoInicial === 'Nota Médica') {
        this.incluirReceta = false;
        this.incluirCita = true;
        this.incluirNota = true;
        this.imprimirNotaEnHoja = true;
        this.incluirEstudio = false;
        this.incluirDiagnostico = true;
        this.incluirInforme = false;
      } else {
        // Por defecto activa Receta (sin membrete ni fecha al imprimir) + Cita + Nota para expediente
        this.incluirReceta = true;
        this.incluirCita = true;
        this.incluirNota = true;
        this.imprimirNotaEnHoja = false;
        this.incluirEstudio = false;
        this.incluirDiagnostico = false;
        this.incluirInforme = false;
        this.textoReceta = '1.- ';
      }
    }
    this.actualizarFormatoAutomatico();
    this.cdr.detectChanges();
  }

  activarSoloMembrete() {
    this.modoSoloMembrete = true;
    this.incluirReceta = false;
    this.incluirCita = false;
    this.incluirNota = false;
    this.incluirEstudio = false;
    this.incluirDiagnostico = false;
    this.incluirInforme = false;
    this.formatoHoja = 'carta';
    this.cdr.detectChanges();
  }

  private actualizarFormatoAutomatico() {
    if (this.modoSoloMembrete) {
      this.formatoHoja = 'carta';
      return;
    }
    // Solo la Receta va sin membrete y en tamaño Recetario; todos los demás llevan membrete en Carta
    if (this.incluirReceta && !this.incluirInforme && !this.incluirEstudio) {
      this.formatoHoja = 'recetario';
    } else {
      this.formatoHoja = 'carta';
    }
  }

  alternarSeccion(seccion: 'receta' | 'cita' | 'nota' | 'estudio' | 'diagnostico' | 'informe') {
    const estabaEnSoloMembrete = this.modoSoloMembrete;
    this.modoSoloMembrete = false;

    if (seccion === 'receta') {
      this.incluirReceta = estabaEnSoloMembrete ? true : !this.incluirReceta;
      if (this.incluirReceta && !this.textoReceta.trim()) {
        this.textoReceta = '1.- ';
      }
      if (!this.incluirReceta && this.incluirNota) {
        this.imprimirNotaEnHoja = true;
      } else if (this.incluirReceta) {
        this.imprimirNotaEnHoja = false;
      }
    } else if (seccion === 'cita') {
      this.incluirCita = estabaEnSoloMembrete ? true : !this.incluirCita;
      if (this.incluirCita && !this.textoCitaMedica.trim()) {
        this.textoCitaMedica = 'Cita en 1 mes';
      }
    } else if (seccion === 'nota') {
      this.incluirNota = estabaEnSoloMembrete ? true : !this.incluirNota;
      if (this.incluirNota && !this.incluirReceta) {
        this.imprimirNotaEnHoja = true;
      }
    } else if (seccion === 'estudio') {
      this.incluirEstudio = estabaEnSoloMembrete ? true : !this.incluirEstudio;
      if (this.incluirEstudio) {
        if (!this.tieneRecetaImprimible) {
          this.incluirReceta = false;
        }
        if (!this.textoEstudio.trim()) {
          this.textoEstudio = 'Favor de realizar:\n';
        }
      }
    } else if (seccion === 'diagnostico') {
      this.incluirDiagnostico = estabaEnSoloMembrete ? true : !this.incluirDiagnostico;
    } else if (seccion === 'informe') {
      this.incluirInforme = estabaEnSoloMembrete ? true : !this.incluirInforme;
      if (this.incluirInforme) {
        if (!this.tieneRecetaImprimible) {
          this.incluirReceta = false;
        }
        if (!this.textoInforme.trim()) {
          const edadTxt = this.edad ? `de ${this.edad} años de edad, ` : '';
          this.textoInforme = `Se trata de paciente ${edadTxt}quien acude a consulta de Neurocirugía.\n\nSin más por el momento, quedo a sus órdenes para cualquier duda o aclaración.`;
        }
      }
    }

    // Garantizar que al menos una sección esté activa en la hoja
    if (!this.incluirReceta && !this.incluirCita && !this.incluirNota && !this.incluirEstudio && !this.incluirInforme) {
      this.incluirReceta = true;
    }
    this.actualizarFormatoAutomatico();
    this.cdr.detectChanges();
  }

  seleccionarCitaRapida(texto: string) {
    this.textoCitaMedica = texto;
    this.cdr.detectChanges();
  }

  get cantidadSeccionesActivas(): number {
    return [
      this.incluirReceta,
      this.incluirCita,
      this.incluirNota,
      this.incluirEstudio,
      this.incluirDiagnostico,
      this.incluirInforme
    ].filter(Boolean).length;
  }

  get etiquetaCombinacionActual(): string {
    if (this.modoSoloMembrete) return 'Solo hoja membretada';
    const partes: string[] = [];
    if (this.incluirReceta) partes.push('Receta');
    if (this.incluirCita) partes.push('Cita médica');
    if (this.incluirNota) partes.push('Nota médica');
    if (this.incluirEstudio) partes.push('Estudio');
    if (this.incluirInforme) partes.push('Informe médico');
    return partes.length > 0 ? partes.join(' + ') : 'Consulta';
  }

  get siguienteNumeroMedicamento(): number {
    const lineas = this.textoReceta.split('\n').filter(l => /^\s*\d+\.-/.test(l));
    return lineas.length + 1;
  }

  insertarRenglonMedicamento() {
    const sig = this.siguienteNumeroMedicamento;
    this.textoReceta = (this.textoReceta ? this.textoReceta.trimEnd() + '\n' : '') + `${sig}.- `;
    this.cdr.detectChanges();
  }

  calcularFilas(texto: string, minimo: number): number {
    if (!texto) return minimo;
    const saltos = texto.split('\n').length;
    return Math.max(minimo, Math.min(14, saltos + 1));
  }

  alCambiarNota() {
    const matchDx = this.textoNotaMedica.match(/ID[xX]:\s*(.+?)(?=PLAN:|$)/s);
    if (matchDx && !this.diagnostico.trim()) {
      this.diagnostico = matchDx[1].trim().replace(/\n/g, ' ');
    }
  }

  seleccionarCopiaDestino(copia: string) {
    this.fuenteArchivo = copia;
    if (copia === 'informes médicos 2.doc' && !this.incluirInforme) {
      this.alternarSeccion('informe');
    }
    this.cdr.detectChanges();
  }

  limpiarNombreArchivo(archivo?: string): string {
    if (!archivo) return '';
    return archivo.replace(/\.(docx|doc|odt)$/i, '');
  }

  alEscribirNombre(valor: string) {
    if (!this.pacienteId) {
      this.pacienteIdSeleccionado = undefined;
    }
    const q = (valor ?? '').trim();
    if (q.length < 2) {
      this.sugerenciasPacientes = [];
      this.mostrarSugerencias = false;
      this.cdr.detectChanges();
      return;
    }
    this.svc.buscar(q, 1, 6).subscribe({
      next: res => {
        this.sugerenciasPacientes = res.pacientes ?? [];
        this.mostrarSugerencias = this.sugerenciasPacientes.length > 0;
        const exacto = this.sugerenciasPacientes.find(
          p => p.nombreCompleto.toLowerCase() === q.toLowerCase()
        );
        if (exacto) {
          this.pacienteIdSeleccionado = exacto.id;
          if (!this.edad && exacto.edad) this.edad = exacto.edad;
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  seleccionarPacienteExistente(p: Paciente) {
    this.pacienteIdSeleccionado = p.id;
    this.nombrePaciente = p.nombreCompleto;
    if (p.edad) this.edad = p.edad;
    if (p.telefono) this.telefonoInicial = p.telefono;
    this.mostrarSugerencias = false;
    this.cdr.detectChanges();
  }

  irAlExpediente(id: number) {
    const ref = this.svc.refDe(id);
    if (!ref) return;
    this.router.navigate(['/expediente', ref]);
  }

  get fechaDdMmYyyy(): string {
    const partes = this.fechaConsulta.split('-');
    return partes.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : this.fechaConsulta;
  }

  get pesoImpreso(): string {
    const limpio = this.peso.trim();
    if (!limpio) return '';
    return limpio.toLowerCase().includes('kg') ? limpio : `${limpio} kg`;
  }

  get tieneRecetaImprimible(): boolean {
    const t = this.textoReceta.trim();
    return this.incluirReceta && t.length > 0 && !/^\d+\.-$/.test(t);
  }

  get tieneEstudioImprimible(): boolean {
    const t = this.textoEstudio.trim();
    return this.incluirEstudio && t.length > 0 && t.toLowerCase() !== 'favor de realizar:';
  }

  /**
   * Estima la cantidad de renglones reales que ocupará el cuerpo impreso
   * para compactar automáticamente el recetario si tiene mucho texto.
   */
  get totalLineasImprimibles(): number {
    const contarRenglones = (txt: string, charsPorLinea = 78): number => {
      const limpio = txt.trim();
      if (!limpio) return 0;
      return limpio
        .split('\n')
        .reduce((acc, l) => acc + Math.max(1, Math.ceil(l.length / charsPorLinea)), 0);
    };

    let total = 0;
    if (this.tensionArterial.trim() || this.peso.trim()) total += 1;
    if (this.tieneRecetaImprimible) total += contarRenglones(this.textoReceta);
    if (this.incluirCita && this.textoCitaMedica.trim()) total += contarRenglones(this.textoCitaMedica);
    if (this.tieneEstudioImprimible) total += 1 + contarRenglones(this.textoEstudio);
    if (this.incluirNota && this.imprimirNotaEnHoja && this.textoNotaMedica.trim()) {
      total += 1 + contarRenglones(this.textoNotaMedica);
    }
    if (this.incluirDiagnostico && this.diagnostico.trim()) total += 1;
    if (this.incluirInforme && this.textoInforme.trim()) total += contarRenglones(this.textoInforme);
    return total;
  }

  get fechaFormateadaLarga(): string {
    const meses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const partes = this.fechaConsulta.split('-');
    if (partes.length !== 3) return this.fechaConsulta;
    const anio = partes[0];
    const mesIdx = Math.max(0, Math.min(11, Number(partes[1]) - 1));
    const dia = Number(partes[2]);
    return `${dia} de ${meses[mesIdx]} de ${anio}`;
  }

  guardarEnExpediente() {
    if (!this.nombrePaciente.trim()) {
      alert('Escribe el nombre del paciente antes de guardar.');
      return;
    }
    this.guardando = true;
    this.mensajeGuardado = '';

    const cabecera = `   ${this.nombrePaciente.trim()}${this.edad ?? ''} a${this.fechaDdMmYyyy}`;
    const pesoFormateado = this.peso
      ? (this.peso.toLowerCase().includes('kg') ? this.peso.trim() : `${this.peso.trim()} kg`)
      : '';
    const signos = (this.tensionArterial || pesoFormateado)
      ? `${this.tensionArterial ? 'Ta ' + this.tensionArterial.trim() : ''} ${pesoFormateado ? 'Peso ' + pesoFormateado : ''}`.trim()
      : '';

    const medicamentosGuardar = this.tieneRecetaImprimible
      ? this.textoReceta.trim()
      : undefined;

    // Armar Cita Médica + Nota Médica en el formato exacto del Dr. Gaxiola: "Cita en X meses (Nota médica)"
    const citaLimpia = this.incluirCita ? this.textoCitaMedica.trim() : '';
    const notaLimpia = this.incluirNota ? this.textoNotaMedica.trim() : '';

    const bloquesNotas: string[] = [];
    if (this.incluirEstudio && this.textoEstudio.trim()) {
      bloquesNotas.push(this.textoEstudio.trim());
    }
    if (citaLimpia && notaLimpia) {
      bloquesNotas.push(`${citaLimpia} (${notaLimpia})`);
    } else if (citaLimpia) {
      bloquesNotas.push(citaLimpia);
    } else if (notaLimpia) {
      bloquesNotas.push(notaLimpia);
    }
    if (this.incluirInforme && this.textoInforme.trim()) {
      bloquesNotas.push(this.textoInforme.trim());
    }

    const notasGuardar = bloquesNotas.length > 0 ? bloquesNotas.join('\n\n') : undefined;
    const dxGuardar = this.incluirDiagnostico && this.diagnostico.trim() ? this.diagnostico.trim() : undefined;

    const textoCompleto = (this.incluirInforme && !this.incluirReceta && !this.incluirCita && !this.incluirNota && !this.incluirEstudio)
      ? `Irapuato, Gto., a ${this.fechaFormateadaLarga}\nA quien corresponda\nInforme Médico del paciente: ${this.nombrePaciente.trim()}\n${this.textoInforme.trim()}`
      : [cabecera, signos, medicamentosGuardar, notasGuardar, dxGuardar ? `IDx: ${dxGuardar}` : undefined]
          .filter(Boolean)
          .join('\n');

    let tipoFinal = 'Consulta';
    if (this.incluirInforme && !this.incluirReceta && !this.incluirNota) {
      tipoFinal = 'Informe Médico';
    } else if (this.incluirEstudio && !this.incluirReceta && !this.incluirNota) {
      tipoFinal = 'Estudio';
    } else if (this.incluirNota && !this.incluirReceta) {
      tipoFinal = 'Nota Médica';
    } else if (this.incluirReceta && !this.incluirNota) {
      tipoFinal = 'Receta';
    } else {
      tipoFinal = 'Consulta';
    }

    this.svc.crearConsulta({
      pacienteId: this.pacienteIdSeleccionado,
      nombrePaciente: this.nombrePaciente.trim(),
      edad: this.edad,
      telefono: this.telefonoInicial,
      fechaConsulta: this.fechaConsulta,
      tensionArterial: this.tensionArterial || undefined,
      peso: pesoFormateado || undefined,
      medicamentos: medicamentosGuardar,
      notasClinicas: notasGuardar,
      diagnostico: dxGuardar,
      textoCompleto,
      tipoRegistro: tipoFinal,
      fuenteArchivo: this.fuenteArchivo
    }).subscribe({
      next: res => {
        this.guardando = false;
        this.pacienteIdSeleccionado = res.pacienteId;
        this.pacienteIdGuardado = res.pacienteId;
        this.mensajeGuardado = `Guardado en ${this.limpiarNombreArchivo(this.fuenteArchivo)} (${this.etiquetaCombinacionActual})`;
        this.guardado.emit(res);
        this.cdr.detectChanges();
      },
      error: () => {
        this.guardando = false;
        this.mensajeGuardado = 'Error al guardar el registro.';
        this.cdr.detectChanges();
      }
    });
  }

  imprimirHoja() {
    const esInformePuro =
      this.incluirInforme &&
      !this.incluirReceta &&
      !this.incluirCita &&
      !this.incluirNota &&
      !this.incluirEstudio;

    this.printPdf.imprimirSinEncabezadosNavegador({
      formatoHoja: this.formatoHoja,
      modoSoloMembrete: this.modoSoloMembrete,
      esInformePuro,
      nombrePaciente: this.nombrePaciente,
      edad: this.edad,
      fechaDdMmYyyy: this.fechaDdMmYyyy,
      fechaFormateadaLarga: this.fechaFormateadaLarga,
      tensionArterial: this.tensionArterial,
      pesoImpreso: this.pesoImpreso,
      textoReceta: this.tieneRecetaImprimible ? this.textoReceta.trim() : undefined,
      textoCitaMedica: this.incluirCita && this.textoCitaMedica.trim() ? this.textoCitaMedica.trim() : undefined,
      textoEstudio: this.tieneEstudioImprimible ? this.textoEstudio.trim() : undefined,
      textoNotaMedica:
        this.incluirNota && this.imprimirNotaEnHoja && this.textoNotaMedica.trim()
          ? this.textoNotaMedica.trim()
          : undefined,
      diagnostico: this.incluirDiagnostico && this.diagnostico.trim() ? this.diagnostico.trim() : undefined,
      textoInforme: this.incluirInforme && this.textoInforme.trim() ? this.textoInforme.trim() : undefined
    });
  }
}
