import { Component, EventEmitter, Input, OnChanges, OnInit, Output, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ExpedientesService, Consulta, Paciente } from '../../services/expedientes.service';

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
            </div>
          </div>

          <!-- Acciones derechas: Copia destino + Guardar + Imprimir + Cerrar -->
          <div class="composer-actions">
            <div class="copy-selector-pill" title="Apartado donde se guardará este registro">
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
              (click)="imprimirHoja()">
              <mat-icon>print</mat-icon>
              <span>Imprimir hoja</span>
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
      <!-- HOJA MEMBRETADA OFICIAL DEL DR. DAVID ANTONIO GAXIOLA GAXIOLA           -->
      <!-- Se auto-acomoda dinámicamente según las secciones combinadas            -->
      <!-- ======================================================================= -->
      <div class="word-sheet" [class.compact-sheet]="cantidadSeccionesActivas >= 3">

        <!-- MEMBRETE OFICIAL IDÉNTICO AL WORD DEL DOCTOR (CON SU LOGO VECTORIAL ORIGINAL) -->
        <header class="gaxiola-letterhead">
          <div class="gaxiola-logo">
            <svg viewBox="0 0 1110 1110" width="72" height="72" xmlns="http://www.w3.org/2000/svg">
              <g transform="translate(152, 150)">
                <path fill="#000000" d="M771,316 L778,290 783,264 784,235 781,207 773,176 757,145 734,115 701,83 678,66 652,50 626,37 600,25 573,17 544,10 517,5 489,1 461,0 433,1 407,2 381,5 357,10 334,14 314,21 294,28 266,41 239,56 212,71 184,90 157,109 131,130 107,153 85,178 64,204 46,230 31,257 18,286 8,314 2,345 0,375 3,405 9,432 19,460 31,484 45,507 62,529 81,547 102,565 126,578 150,589 176,598 202,603 230,605 259,603 289,598 320,588 350,575 366,601 371,631 373,664 370,697 368,714 370,734 373,757 380,780 390,806 404,831 425,855 450,878 514,802 504,779 498,746 499,708 512,672 527,671 545,665 567,652 590,632 614,605 636,567 656,520 672,460 681,452 692,442 705,429 719,414 734,395 747,373 760,346 771,316 Z"/>
              </g>
              <g transform="translate(183, 175)">
                <path fill="#FFFFFF" d="M675,95 L661,95 650,98 641,103 638,104 639,91 637,75 629,61 614,46 609,44 602,41 595,38 586,35 578,31 568,26 556,23 545,19 553,36 559,54 557,71 547,88 545,91 542,92 537,92 533,90 530,87 530,82 530,79 533,75 537,67 539,56 536,46 532,38 524,29 519,21 513,15 509,10 494,8 478,5 464,3 448,2 434,0 418,0 404,2 388,3 376,13 369,25 365,35 363,39 360,33 355,28 350,23 343,19 336,18 327,16 317,18 306,22 291,28 277,35 260,44 243,52 227,61 212,69 201,77 192,82 187,87 182,92 178,98 175,104 171,123 169,144 171,166 176,186 178,190 176,195 175,197 172,200 168,200 164,200 161,197 159,195 152,177 149,159 149,140 151,123 145,123 138,123 132,124 125,126 119,127 113,130 107,133 103,137 100,140 97,143 93,146 90,150 86,166 84,180 87,192 96,202 99,205 99,209 99,212 97,216 95,219 90,219 87,219 83,218 76,210 70,203 66,195 64,184 59,195 51,206,47 215,43 223,37 241,33 253,33 265,36 272,21 276,11 285,4 298,0 312,0 335,2 370,13 409,27 445,37 459,48 476,64 492,82 507,97 519,115 530,130 534,143 534,139 522,138 512,139 501,142 491,143 488,146 485,151 484,155 484,158 485,161 488,162 492,161 496,161 496,159 505,158 514,161 522,166 531,178 538,194 544,210 547,228 547,247 545,264 542,281 538,296 531,280 525,271 511 Z"/>
              </g>
              <g transform="translate(368, 201)">
                <path fill="#000000" d="M230,68 L237,71 245,72 250,75 257,78 263,82 270,87 276,92 283,98 286,101 291,101 295,101 298,98 301,95 301,91 301,88 298,84 288,75 278,66 266,61 256,55 268,46 276,35 283,25 289,15 289,10 289,6 286,3 283,0 279,0 276,0 272,3 270,6 266,15 260,23 252,32 242,41 229,46 214,51 199,52 180,49 151,45 122,48 95,55 69,66 46,81 26,97 12,111 2,124 0,128 0,131 2,135 4,138 9,140 13,140 16,137 19,134 26,124 39,112 56,100 76,87 98,77 124,68 150,66 175,69 183,71 190,72 197,72 204,72 211,72 217,71 224,69 230,68 Z"/>
              </g>
              <g transform="translate(705, 299)">
                <path fill="#000000" d="M182,52 L181,48 179,45 175,43 171,43 168,45 165,46 163,50 162,55 162,60 162,68 159,73 153,81 151,83 148,86 145,88 140,89 140,75 138,60 133,48 128,36 119,26 109,16 96,7 81,0 79,0 74,0 71,3 69,6 67,10 69,13 70,17 74,19 87,25 97,32 106,40 112,50 117,60 119,72 120,86 119,101 117,105 116,109 113,114 109,117 100,122 89,125 76,128 63,129 48,129 35,129 23,128 12,127 8,127 4,128 1,131 0,135 0,140 2,142 4,145 8,147 18,148 30,150 44,150 61,150 77,148 93,145 109,140 122,132 128,128 132,122 135,117 138,111 149,108 158,104 163,99 169,94 176,83 181,73 182,63 182,52 Z"/>
              </g>
              <g transform="translate(210, 486)">
                <path fill="#000000" d="M193,89 L188,91 187,93 185,98 185,102 187,109 187,115 184,121 181,125 175,128 167,128 157,125 145,119 142,119 138,119 135,121 132,124 126,131 119,137 111,141 102,144 92,145 83,147 75,145 68,142 57,134 53,124 53,114 56,102 59,89 60,76 59,62 56,47 49,34 42,22 30,10 16,0 11,0 9,0 4,1 1,4 0,9 1,13 3,16 6,19 26,36 36,57 39,79 36,96 33,116 36,135 44,150 59,161 69,165 80,167 92,167 103,165 115,161 125,157 135,150 144,141 154,145 162,147 170,148 177,148 183,147 187,145 191,144 194,141 201,132 206,121 207,109 204,96 203,92 200,91 195,89 193,89 Z"/>
              </g>
              <g transform="translate(587, 385)">
                <path fill="#000000" d="M141,105 L128,105 113,105 99,108 82,112 66,120 50,128 34,141 21,157 20,156 20,150 21,138 27,124 37,111 50,100 59,91 64,82 67,74 67,66 66,58 63,48 59,39 53,31 47,23 40,15 31,8 24,2 21,0 17,0 13,2 10,5 8,8 8,12 10,16 13,19 26,29 37,41 44,54 47,66 47,69 46,74 44,78 40,84 30,91 21,100 14,108 8,117 4,125 1,134 0,143 0,151 1,161 5,169 11,176 18,182 23,183 27,183 30,180 33,177 47,158 63,144 80,135 96,130 112,127 125,125 138,125 145,124 148,121 149,117 149,112 145,107 141,105 Z"/>
              </g>
              <g transform="translate(600, 584)">
                <path fill="#FFFFFF" d="M169,17 L152,6 132,0 107,1 83,7 59,17 36,30 18,46 5,63 0,82 0,103 5,123 14,144 25,161 38,177 53,187 66,194 80,191 99,177 122,154 143,125 162,95 175,64 178,37 169,17 Z"/>
              </g>
              <g transform="translate(556, 710)">
                <path fill="#FFFFFF" d="M0,0 L6,25 8,62 6,101 3,131 2,150 2,169 5,189 9,207 16,227 25,245 35,261 49,275 65,255 52,223 46,181 49,137 65,101 57,92 48,84 39,72 32,59 23,45 16,30 9,16 0,0 Z"/>
              </g>
            </svg>
          </div>

          <div class="gaxiola-header-text">
            <div class="w-dr-name">DR DAVID ANTONIO GAXIOLA GAXIOLA</div>
            <div class="w-specialty">NEUROCIRUJANO</div>
            <div class="w-uni">UNIVERSIDAD AUTONOMA DE GUADALAJARA</div>
            <div class="w-cmn">CENTRO MEDICO NACIONAL DEL NORESTE</div>
            <div class="w-cert">CERTIFICADO POR EL CONSEJO MEXICANO DE CIRUGIA NEUROLOGICA No. 498</div>
            <div class="w-cp">CP 1909265 &nbsp;&nbsp;&nbsp; C. ESP. 3270114</div>
          </div>
        </header>

        <!-- =============================================================== -->
        <!-- CUERPO DINÁMICO DE LA HOJA (SE ACOMODA SEGÚN LO SELECCIONADO)    -->
        <!-- =============================================================== -->
        <div class="sheet-dynamic-body">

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
                  class="w-input-informe-pac"
                  autocomplete="off"
                />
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
                  class="w-input-header w-nombre"
                  autocomplete="off"
                />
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

              <div class="w-edad-group">
                <input type="number" [(ngModel)]="edad" placeholder="Edad" class="w-input-header w-edad" />
                <span class="w-a-label">a</span>
              </div>

              <div class="w-fecha-group">
                <input type="date" [(ngModel)]="fechaConsulta" class="w-input-header w-fecha no-print" />
                <span class="only-print w-fecha-impresa">{{ fechaDdMmYyyy }}</span>
              </div>
            </div>

            <!-- Renglón 2: Signos Vitales (Ta 125/80   Peso 67.2 kg) -->
            <div class="carta-row-vitales" [class.no-print]="!tensionArterial && !peso">
              <div class="w-vital-pair" [class.no-print]="!tensionArterial">
                <span>Ta</span>
                <input type="text" [(ngModel)]="tensionArterial" placeholder="120/80" class="w-input-vital" />
              </div>
              <div class="w-vital-pair" [class.no-print]="!peso">
                <span>Peso</span>
                <input type="text" [(ngModel)]="peso" placeholder="70 kg" class="w-input-vital" />
              </div>
            </div>
          </ng-template>

          <!-- ============================================================= -->
          <!-- SECCIÓN 1: RECETA MÉDICA (MEDICAMENTOS 1.-, 2.-)              -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirReceta">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">RECETA MÉDICA (MEDICAMENTOS E INDICACIONES)</span>
              <button type="button" class="btn-add-med" (click)="insertarRenglonMedicamento()">
                + Agregar medicamento ({{ siguienteNumeroMedicamento }}.-)
              </button>
            </div>

            <textarea
              [(ngModel)]="textoReceta"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoReceta, 4)"
              placeholder="1.- MEDICAMENTO tabletas XX mg: tomar 1 tableta cada 24 hr en la noche sin suspender&#10;2.- ...">
            </textarea>
            <div class="only-print-block w-print-body" *ngIf="textoReceta.trim()">{{ textoReceta }}</div>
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
              {{ textoCitaMedica }}
            </div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 3: SOLICITUD DE ESTUDIO (TAC, RMN, RX, LABS)          -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirEstudio">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">SOLICITUD DE ESTUDIO</span>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(incluirReceta || incluirCita) && textoEstudio.trim()">
              ESTUDIO SOLICITADO:
            </div>
            <textarea
              [(ngModel)]="textoEstudio"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoEstudio, 3)"
              placeholder="Favor de realizar:&#10;TOMOGRAFIA AXIAL COMPUTARIZADA DE CRANEO simple y contrastada">
            </textarea>
            <div class="only-print-block w-print-body" *ngIf="textoEstudio.trim()">{{ textoEstudio }}</div>
          </div>

          <!-- ============================================================= -->
          <!-- SECCIÓN 4: NOTA MÉDICA / CONSULTA CLÍNICA                     -->
          <!-- ============================================================= -->
          <div class="sheet-section-block" *ngIf="incluirNota" [class.no-print]="!imprimirNotaEnHoja">
            <div class="sheet-section-toolbar no-print">
              <span class="sec-tag">NOTA MÉDICA / EVOLUCIÓN (APP, PA, EF, PLAN)</span>
              <label class="print-toggle-label" title="Elige si esta nota médica también se imprime en la hoja membretada o solo se guarda en el expediente">
                <input type="checkbox" [(ngModel)]="imprimirNotaEnHoja" />
                <span>Imprimir en la hoja membretada</span>
              </label>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(incluirReceta || incluirCita || incluirEstudio) && textoNotaMedica.trim()">
              NOTA MÉDICA / EVOLUCIÓN:
            </div>
            <textarea
              [(ngModel)]="textoNotaMedica"
              (ngModelChange)="alCambiarNota()"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoNotaMedica, 4)"
              placeholder="Paciente acude a valoración neurológica... (APP, PA, EF, evolución clínica, PLAN)">
            </textarea>
            <div class="only-print-block w-print-body" *ngIf="imprimirNotaEnHoja && textoNotaMedica.trim()">{{ textoNotaMedica }}</div>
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
          <div class="sheet-section-block" *ngIf="incluirInforme">
            <div class="sheet-section-toolbar no-print" *ngIf="incluirReceta || incluirCita || incluirNota || incluirEstudio">
              <span class="sec-tag">INFORME MÉDICO</span>
            </div>

            <div class="only-print-block formal-section-heading" *ngIf="(incluirReceta || incluirCita || incluirNota || incluirEstudio) && textoInforme.trim()">
              INFORME MÉDICO:
            </div>
            <textarea
              [(ngModel)]="textoInforme"
              class="w-textarea-auto no-print"
              [rows]="calcularFilas(textoInforme, 7)"
              placeholder="Se trata de paciente masculino/femenino de XX años de edad, quien...&#10;&#10;Sin más por el momento, quedo a sus órdenes para cualquier duda o aclaración.">
            </textarea>
            <div class="only-print-block w-print-informe" *ngIf="textoInforme.trim()">{{ textoInforme }}</div>
          </div>

        </div>

        <!-- PIE DE PÁGINA MEMBRETADO IDÉNTICO AL WORD DEL DR. GAXIOLA (SIEMPRE HASTA ABAJO) -->
        <footer class="gaxiola-footer">
          <div class="w-atentamente">A T E N T A M E N T E</div>
          <div class="w-firma-nombre">DR DAVID ANTONIO GAXIOLA GAXIOLA</div>
          <div class="w-direccion">
            AV. REFORMA No. 56 10° piso, &nbsp;int. 10-B &nbsp;&nbsp;FRAC. GAMEZ, TEL (01 462) 6244355, IRAPUATO, GTO.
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
    /* HOJA MEMBRETADA OFICIAL DEL DR. GAXIOLA (AUTO-ACOMODABLE)                */
    /* ========================================================================= */
    .word-sheet {
      background: #ffffff;
      max-width: 850px;
      width: 100%;
      min-height: 920px;
      margin: 0 auto;
      padding: clamp(22px, 3.5vw, 36px) clamp(20px, 4vw, 44px) 28px;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      box-shadow: 0 10px 28px -8px rgba(15, 23, 42, 0.12);
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
      display: flex;
      flex-direction: column;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .gaxiola-letterhead {
      display: flex;
      align-items: flex-start;
      justify-content: center;
      position: relative;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 1.5px solid #000000;
    }
    .gaxiola-logo {
      position: absolute;
      left: 0;
      top: 0;
    }
    .gaxiola-header-text {
      text-align: center;
      padding: 0 76px;
      line-height: 1.22;
      max-width: 100%;
    }
    .w-dr-name {
      font-family: Arial, Helvetica, sans-serif;
      font-size: clamp(14pt, 2.4vw, 17.5pt);
      font-weight: 700;
      color: #000000;
    }
    .w-specialty {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #000000;
      margin-top: 1px;
    }
    .w-uni, .w-cmn {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      font-weight: 700;
      font-style: italic;
      color: #000000;
    }
    .w-cert {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      font-style: italic;
      color: #000000;
      margin-top: 1px;
    }
    .w-cp {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 8.5pt;
      color: #000000;
      margin-top: 1px;
    }

    /* Cuerpo Dinámico que acomoda las secciones combinadas */
    .sheet-dynamic-body {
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
    .w-edad-group { display: flex; align-items: baseline; gap: 4px; flex-shrink: 0; }
    .w-edad { width: 48px; text-align: right; }
    .w-a-label { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; }
    .w-fecha-group { flex-shrink: 0; }
    .w-fecha { width: 140px; }
    .w-fecha-impresa { font-family: Arial, sans-serif; font-size: 11pt; font-weight: 700; font-style: italic; }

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

    /* Pie de Página Oficial del Dr. Gaxiola (Anclado siempre hasta abajo) */
    .gaxiola-footer {
      margin-top: auto;
      padding-top: 20px;
      text-align: center;
      font-family: Arial, Helvetica, sans-serif;
      color: #000000;
      width: 100%;
    }
    .w-atentamente {
      font-size: 10pt;
      margin-bottom: 30px;
      letter-spacing: 0.05em;
    }
    .w-firma-nombre {
      font-size: 10pt;
      font-weight: 700;
      margin-bottom: 5px;
    }
    .w-direccion {
      font-size: 8.5pt;
      border-top: 1.5px solid #000000;
      padding-top: 5px;
      line-height: 1.3;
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
        gap: 8px;
      }
      .gaxiola-logo {
        position: static;
      }
      .gaxiola-header-text {
        padding: 0;
      }
      .w-dr-name {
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
      @page {
        size: letter;
        margin: 12mm 14mm;
      }
      .no-print { display: none !important; }
      .only-print { display: inline !important; }
      .only-print-block { display: block !important; }
      .word-sheet {
        box-shadow: none !important;
        border: none !important;
        padding: 0 !important;
        max-width: 100% !important;
        min-height: 92vh !important;
        display: flex !important;
        flex-direction: column !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .gaxiola-letterhead {
        flex-direction: row !important;
        justify-content: center !important;
      }
      .gaxiola-logo {
        position: absolute !important;
        left: 0 !important;
        top: 0 !important;
      }
      .gaxiola-header-text {
        padding: 0 76px !important;
      }
      .gaxiola-footer {
        margin-top: auto !important;
        padding-top: 16px !important;
        break-inside: avoid;
        page-break-inside: avoid;
      }
      .w-input-header, .w-input-vital, .w-input-informe-pac {
        border: none !important;
        padding-left: 0 !important;
        padding-right: 0 !important;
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
  @Input() tipoInicial?: 'Consulta' | 'Nota Médica' | 'Receta' | 'Estudio' | 'Informe Médico';
  @Input() consultaInicial: Consulta | null = null;
  @Input() mostrarCerrar = false;

  @Output() guardado = new EventEmitter<{ id: number; pacienteId: number; nombreCompleto: string }>();
  @Output() cerrar = new EventEmitter<void>();

  // Secciones independientes y combinables dentro de la Hoja Membretada
  incluirReceta = true;
  incluirCita = true;
  incluirNota = true;
  incluirEstudio = false;
  incluirDiagnostico = true;
  incluirInforme = false;
  imprimirNotaEnHoja = true;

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
    if (this.pacienteId) this.pacienteIdSeleccionado = this.pacienteId;
    if (this.nombreInicial) this.nombrePaciente = this.nombreInicial;
    if (this.edadInicial !== undefined) this.edad = this.edadInicial;
    if (this.fuenteInicial) {
      this.fuenteArchivo = this.fuenteInicial.split('|')[0].trim();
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
        this.incluirEstudio = false;
        this.incluirDiagnostico = true;
        this.incluirInforme = false;
      } else {
        // Por defecto activa Receta + Cita médica + Nota médica + Diagnóstico
        this.incluirReceta = true;
        this.incluirCita = true;
        this.incluirNota = true;
        this.incluirEstudio = false;
        this.incluirDiagnostico = true;
        this.incluirInforme = false;
        this.textoReceta = '1.- ';
      }
    }
    this.cdr.detectChanges();
  }

  alternarSeccion(seccion: 'receta' | 'cita' | 'nota' | 'estudio' | 'diagnostico' | 'informe') {
    if (seccion === 'receta') {
      this.incluirReceta = !this.incluirReceta;
      if (this.incluirReceta && !this.textoReceta.trim()) {
        this.textoReceta = '1.- ';
      }
    } else if (seccion === 'cita') {
      this.incluirCita = !this.incluirCita;
      if (this.incluirCita && !this.textoCitaMedica.trim()) {
        this.textoCitaMedica = 'Cita en 1 mes';
      }
    } else if (seccion === 'nota') {
      this.incluirNota = !this.incluirNota;
    } else if (seccion === 'estudio') {
      this.incluirEstudio = !this.incluirEstudio;
      if (this.incluirEstudio && !this.textoEstudio.trim()) {
        this.textoEstudio = 'Favor de realizar:\n';
      }
    } else if (seccion === 'diagnostico') {
      this.incluirDiagnostico = !this.incluirDiagnostico;
    } else if (seccion === 'informe') {
      this.incluirInforme = !this.incluirInforme;
      if (this.incluirInforme && !this.textoInforme.trim()) {
        const edadTxt = this.edad ? `de ${this.edad} años de edad, ` : '';
        this.textoInforme = `Se trata de paciente ${edadTxt}quien acude a consulta de Neurocirugía.\n\nSin más por el momento, quedo a sus órdenes para cualquier duda o aclaración.`;
      }
    }

    // Garantizar que al menos una sección esté activa en la hoja
    if (!this.incluirReceta && !this.incluirCita && !this.incluirNota && !this.incluirEstudio && !this.incluirInforme) {
      this.incluirReceta = true;
    }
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
    this.router.navigate(['/expediente', id]);
  }

  get fechaDdMmYyyy(): string {
    const partes = this.fechaConsulta.split('-');
    return partes.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : this.fechaConsulta;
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

    const medicamentosGuardar = this.incluirReceta && this.textoReceta.trim()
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
    window.print();
  }
}
