import { Component, HostListener, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService, EVENTO_SESION_EXPIRADA } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, MatIconModule],
  template: `
    <!-- ===================================================================== -->
    <!-- PANTALLA DE ACCESO CON PIN (CON ANIMACIONES FLUIDAS)                  -->
    <!-- ===================================================================== -->
    <div class="pin-lock-screen" *ngIf="!desbloqueado" [class.unlocking]="animandoExito">
      <!-- Halos ambientales animados de fondo -->
      <div class="ambient-glow glow-1"></div>
      <div class="ambient-glow glow-2"></div>

      <div class="pin-card" [class.shake]="errorPin" [class.success-card]="animandoExito">
        <div class="pin-header">
          <div class="logo-ring" [class.success-ring]="animandoExito">
            <img src="logo-docapp-badge.png" alt="Logo Dr. Gaxiola" class="pin-logo" />
            <div class="unlock-badge" *ngIf="animandoExito">✓</div>
          </div>
          <div class="pin-eyebrow">NEUROCIRUGÍA · IRAPUATO, GTO.</div>
          <h1 class="pin-doctor">Dr. David Antonio Gaxiola Gaxiola</h1>
          <p class="pin-subtitle">
            {{ animandoExito ? '¡Bienvenido, Doctor! Abriendo expedientes…' : 'Ingrese su PIN de 4 dígitos para acceder a los expedientes' }}
          </p>
        </div>

        <!-- Indicadores visuales animados de los 4 dígitos -->
        <div class="pin-dots-row">
          <div
            *ngFor="let i of [0, 1, 2, 3]"
            class="pin-dot-box"
            [style.--idx]="i"
            [class.filled]="pinIngresado.length > i"
            [class.active]="!animandoExito && pinIngresado.length === i"
            [class.error]="errorPin"
            [class.success]="animandoExito">
            <span class="dot-symbol" *ngIf="pinIngresado.length > i">●</span>
            <span class="cursor-bar" *ngIf="!animandoExito && pinIngresado.length === i"></span>
          </div>
        </div>

        <div class="pin-error-msg" *ngIf="errorPin">
          {{ mensajeErrorPin }}
        </div>

        <div class="pin-success-msg" *ngIf="animandoExito">
          ✓ Acceso verificado correctamente
        </div>

        <!-- Teclado numérico grande (fácil para computadora, tablet o celular) -->
        <div class="pin-keypad" [class.keypad-disabled]="animandoExito">
          <button
            *ngFor="let num of ['1','2','3','4','5','6','7','8','9']"
            type="button"
            class="key-btn"
            (click)="agregarDigito(num)">
            <span class="key-num">{{ num }}</span>
          </button>
          <button type="button" class="key-btn action-key" (click)="limpiarPin()">
            Limpiar
          </button>
          <button type="button" class="key-btn" (click)="agregarDigito('0')">
            <span class="key-num">0</span>
          </button>
          <button type="button" class="key-btn action-key" (click)="borrarUltimo()">
            ⌫
          </button>
        </div>

        <label class="remember-check">
          <input type="checkbox" [(ngModel)]="recordarDispositivo" />
          <span>Recordar acceso en este dispositivo</span>
        </label>
      </div>
    </div>

    <!-- ===================================================================== -->
    <!-- APLICACIÓN DESBLOQUEADA                                               -->
    <!-- ===================================================================== -->
    <ng-container *ngIf="desbloqueado">
      <div class="app-unlocked-enter">
        <router-outlet></router-outlet>
      </div>

      <!-- Modal para cambiar el PIN cuando el doctor lo desee -->
      <div class="modal-backdrop no-print" *ngIf="mostrandoModalPin" (click)="mostrandoModalPin = false">
        <div class="modal-pin-card" (click)="$event.stopPropagation()">
          <h3>Configuración de Seguridad (PIN)</h3>
          <p>Puede bloquear la pantalla ahora o cambiar su PIN de 4 dígitos.</p>

          <div class="modal-form">
            <label>Nuevo PIN de 4 dígitos:</label>
            <input
              type="password"
              maxlength="4"
              inputmode="numeric"
              [(ngModel)]="nuevoPinTemp"
              placeholder="Ej. 4355"
              class="modal-pin-input"
            />
            <span class="modal-msg" *ngIf="mensajeCambioPin">{{ mensajeCambioPin }}</span>
          </div>

          <div class="modal-actions">
            <button type="button" class="btn-lock-now" (click)="bloquearAhora()">
              🔒 Bloquear pantalla ahora
            </button>
            <div class="modal-right-btns">
              <button type="button" class="btn-cancel" (click)="mostrandoModalPin = false">Cerrar</button>
              <button type="button" class="btn-save-pin" (click)="guardarNuevoPin()">Guardar nuevo PIN</button>
            </div>
          </div>
        </div>
      </div>
    </ng-container>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      background: #f8fafc;
    }

    @media print {
      :host {
        min-height: 0 !important;
        height: auto !important;
        background: #ffffff !important;
      }
    }

    .pin-lock-screen {
      min-height: 100vh;
      width: 100%;
      background: radial-gradient(circle at 50% 25%, #13253d 0%, #0d1726 70%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px 14px;
      position: relative;
      overflow: hidden;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      transition: opacity 0.35s ease, transform 0.35s ease;
    }
    .pin-lock-screen.unlocking {
      animation: screenUnlockOut 0.42s 0.45s cubic-bezier(0.4, 0, 0.2, 1) forwards;
    }
    @keyframes screenUnlockOut {
      to {
        opacity: 0;
        transform: scale(1.03);
      }
    }

    /* Halos ambientales sutiles en movimiento */
    .ambient-glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(70px);
      pointer-events: none;
      opacity: 0.25;
      animation: floatGlow 8s infinite alternate ease-in-out;
    }
    .glow-1 {
      width: 320px;
      height: 320px;
      background: #11695b;
      top: -60px;
      left: -60px;
    }
    .glow-2 {
      width: 280px;
      height: 280px;
      background: #0f766e;
      bottom: -50px;
      right: -50px;
      animation-delay: -4s;
    }
    @keyframes floatGlow {
      0% { transform: translate(0, 0) scale(1); }
      100% { transform: translate(25px, 20px) scale(1.12); }
    }

    .pin-card {
      position: relative;
      z-index: 2;
      background: #ffffff;
      width: 100%;
      max-width: 396px;
      border-radius: 22px;
      padding: 28px 24px 24px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.42);
      text-align: center;
      animation: cardEntrance 0.45s cubic-bezier(0.22, 1, 0.36, 1);
      transition: transform 0.25s ease, box-shadow 0.25s ease;
    }
    @keyframes cardEntrance {
      0% {
        opacity: 0;
        transform: translateY(22px) scale(0.96);
      }
      100% {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .pin-card.shake {
      animation: shakeAnim 0.42s cubic-bezier(0.36, 0.07, 0.19, 0.97);
    }
    @keyframes shakeAnim {
      0%, 100% { transform: translateX(0); }
      15%, 45%, 75% { transform: translateX(-9px); }
      30%, 60%, 90% { transform: translateX(9px); }
    }

    /* Anillo animado alrededor del logo */
    .logo-ring {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 5px;
      border-radius: 18px;
      margin-bottom: 10px;
      background: linear-gradient(135deg, rgba(17, 105, 91, 0.15), rgba(16, 185, 129, 0.08));
      animation: logoPulse 3s infinite ease-in-out;
    }
    .logo-ring.success-ring {
      background: #d1fae5;
      animation: ringSuccessPop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes logoPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(17, 105, 91, 0.22); }
      50% { box-shadow: 0 0 0 8px rgba(17, 105, 91, 0); }
    }
    @keyframes ringSuccessPop {
      0% { transform: scale(0.9); }
      60% { transform: scale(1.12); }
      100% { transform: scale(1); }
    }

    .pin-logo {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      object-fit: cover;
      display: block;
    }
    .unlock-badge {
      position: absolute;
      bottom: -4px;
      right: -4px;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #10b981;
      color: #ffffff;
      font-size: 13px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #ffffff;
      animation: dotPopIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }

    .pin-eyebrow {
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #11695b;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .pin-doctor {
      margin: 0 0 6px;
      font-size: 19px;
      font-weight: 800;
      color: #0f172a;
    }
    .pin-subtitle {
      margin: 0 0 20px;
      font-size: 13.5px;
      color: #64748b;
      line-height: 1.4;
      transition: color 0.2s;
    }

    /* Cajas de los 4 dígitos con animación de pulso, rebote y ola de éxito */
    .pin-dots-row {
      display: flex;
      justify-content: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .pin-dot-box {
      position: relative;
      width: 54px;
      height: 58px;
      border-radius: 14px;
      border: 2px solid #cbd5e1;
      background: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      color: #0f172a;
      transition: border-color 0.18s ease, background 0.18s ease, transform 0.18s ease, box-shadow 0.18s ease;
    }

    /* Casilla activa esperando el siguiente número */
    .pin-dot-box.active {
      border-color: #11695b;
      background: #ffffff;
      transform: translateY(-2px);
      animation: activeBoxPulse 1.6s infinite ease-in-out;
    }
    @keyframes activeBoxPulse {
      0%, 100% { box-shadow: 0 0 0 3px rgba(17, 105, 91, 0.14); }
      50% { box-shadow: 0 0 0 6px rgba(17, 105, 91, 0.24); }
    }

    /* Barrita parpadeante dentro de la casilla activa */
    .cursor-bar {
      width: 18px;
      height: 2.5px;
      border-radius: 2px;
      background: #11695b;
      position: absolute;
      bottom: 12px;
      animation: blinkCursor 1s infinite ease-in-out;
    }
    @keyframes blinkCursor {
      0%, 100% { opacity: 1; transform: scaleX(1); }
      50% { opacity: 0.25; transform: scaleX(0.7); }
    }

    /* Casilla cuando entra un número (rebote elástico) */
    .pin-dot-box.filled {
      border-color: #11695b;
      background: #f0fdf9;
      color: #11695b;
      animation: boxBounce 0.26s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes boxBounce {
      0% { transform: scale(0.88); }
      60% { transform: scale(1.08) translateY(-3px); }
      100% { transform: scale(1) translateY(0); }
    }

    /* Punto interior que aparece con efecto pop */
    .dot-symbol {
      display: inline-block;
      animation: dotPopIn 0.24s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    @keyframes dotPopIn {
      0% { opacity: 0; transform: scale(0.2); }
      70% { opacity: 1; transform: scale(1.25); }
      100% { opacity: 1; transform: scale(1); }
    }

    /* Ola verde de éxito al completar los 4 dígitos correctos */
    .pin-dot-box.success {
      border-color: #10b981;
      background: #d1fae5;
      color: #047857;
      animation: successWave 0.38s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
      animation-delay: calc(var(--idx, 0) * 55ms);
    }
    @keyframes successWave {
      0% { transform: translateY(0) scale(1); }
      50% { transform: translateY(-7px) scale(1.1); box-shadow: 0 8px 18px rgba(16, 185, 129, 0.28); }
      100% { transform: translateY(0) scale(1.03); }
    }

    .pin-dot-box.error {
      border-color: #ef4444;
      background: #fef2f2;
      color: #dc2626;
    }

    .pin-error-msg {
      color: #dc2626;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 12px;
      animation: dotPopIn 0.2s ease;
    }

    .pin-success-msg {
      color: #0f766e;
      font-size: 13.5px;
      font-weight: 700;
      margin-bottom: 12px;
      animation: dotPopIn 0.25s ease;
    }

    .pin-keypad {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin: 16px 0 18px;
      transition: opacity 0.2s;
    }
    .pin-keypad.keypad-disabled {
      opacity: 0.5;
      pointer-events: none;
    }
    .key-btn {
      height: 54px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      color: #0f172a;
      font-size: 20px;
      font-weight: 700;
      cursor: pointer;
      transition: transform 0.12s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.14s, border-color 0.14s, box-shadow 0.14s;
      user-select: none;
      position: relative;
      overflow: hidden;
    }
    .key-btn:hover {
      background: #f0fdf9;
      border-color: #11695b;
      color: #11695b;
      transform: translateY(-1px);
      box-shadow: 0 4px 10px rgba(17, 105, 91, 0.1);
    }
    .key-btn:active {
      transform: scale(0.92);
      background: #d1fae5;
    }
    .key-btn.action-key {
      font-size: 13.5px;
      font-weight: 600;
      color: #475569;
    }

    .remember-check {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      color: #475569;
      cursor: pointer;
      user-select: none;
    }
    .remember-check input {
      width: 16px;
      height: 16px;
      accent-color: #11695b;
      cursor: pointer;
    }

    /* Animación suave de entrada al desbloquear la app */
    .app-unlocked-enter {
      animation: appFadeIn 0.35s ease-out;
    }
    @keyframes appFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    /* Modal para Cambiar PIN / Bloquear */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(13, 23, 38, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 16px;
      animation: appFadeIn 0.18s ease;
    }
    .modal-pin-card {
      background: #ffffff;
      border-radius: 16px;
      max-width: 400px;
      width: 100%;
      padding: 22px 24px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
      animation: cardEntrance 0.25s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .modal-pin-card h3 {
      margin: 0 0 6px;
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
    }
    .modal-pin-card p {
      margin: 0 0 16px;
      font-size: 13px;
      color: #64748b;
    }
    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 18px;
    }
    .modal-form label {
      font-size: 12.5px;
      font-weight: 600;
      color: #334155;
    }
    .modal-pin-input {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.2em;
      text-align: center;
      outline: none;
    }
    .modal-pin-input:focus {
      border-color: #11695b;
    }
    .modal-msg {
      font-size: 12.5px;
      font-weight: 600;
      color: #0f766e;
    }
    .modal-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .btn-lock-now {
      width: 100%;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 10px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-lock-now:hover {
      background: #e2e8f0;
    }
    .modal-right-btns {
      display: flex;
      gap: 8px;
    }
    .btn-cancel {
      flex: 1;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #475569;
      padding: 9px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-save-pin {
      flex: 1.5;
      background: #11695b;
      border: 1px solid #11695b;
      color: #ffffff;
      padding: 9px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
  `]
})
export class App implements OnInit {
  desbloqueado = false;
  pinIngresado = '';
  errorPin = false;
  mensajeErrorPin = 'PIN incorrecto. Intente nuevamente.';
  verificando = false;
  animandoExito = false;
  recordarDispositivo = true;

  mostrandoModalPin = false;
  nuevoPinTemp = '';
  mensajeCambioPin = '';
  private tituloOriginal = 'Expedientes Clínicos — Dr. Gaxiola';

  constructor(private cdr: ChangeDetectorRef, private auth: AuthService) {}

  @HostListener('window:beforeprint')
  alAntesDeImprimir() {
    this.tituloOriginal = document.title || this.tituloOriginal;
    document.title = ' ';
  }

  @HostListener('window:afterprint')
  alDespuesDeImprimir() {
    document.title = this.tituloOriginal;
  }

  ngOnInit() {
    // La sesión la entrega y firma el servidor al validar el PIN; el navegador ya no conoce el PIN.
    this.desbloqueado = this.auth.haySesion();

    window.addEventListener('gaxiola-abrir-pin-modal', () => {
      this.nuevoPinTemp = '';
      this.mensajeCambioPin = '';
      this.mostrandoModalPin = true;
      this.cdr.detectChanges();
    });

    // Si el servidor rechaza la sesión (expiró o es inválida) se vuelve a pedir el PIN
    window.addEventListener(EVENTO_SESION_EXPIRADA, () => {
      this.mostrandoModalPin = false;
      this.animandoExito = false;
      this.verificando = false;
      this.desbloqueado = false;
      this.pinIngresado = '';
      this.cdr.detectChanges();
    });
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    if (this.desbloqueado || this.animandoExito) return;
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault();
      this.agregarDigito(event.key);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      this.borrarUltimo();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.limpiarPin();
    }
  }

  agregarDigito(d: string) {
    if (this.pinIngresado.length >= 4 || this.animandoExito || this.verificando) return;
    this.errorPin = false;
    this.pinIngresado += d;
    if (this.pinIngresado.length === 4) {
      this.verificarPin();
    }
    this.cdr.detectChanges();
  }

  borrarUltimo() {
    if (this.animandoExito || this.verificando) return;
    this.errorPin = false;
    this.pinIngresado = this.pinIngresado.slice(0, -1);
    this.cdr.detectChanges();
  }

  limpiarPin() {
    if (this.animandoExito || this.verificando) return;
    this.errorPin = false;
    this.pinIngresado = '';
    this.cdr.detectChanges();
  }

  private verificarPin() {
    this.verificando = true;
    this.auth.login(this.pinIngresado, this.recordarDispositivo).subscribe({
      next: () => {
        this.errorPin = false;
        this.animandoExito = true;
        this.cdr.detectChanges();

        // Dar tiempo a la animación de ola verde y desbloqueo suave antes de mostrar los expedientes
        setTimeout(() => {
          this.desbloqueado = true;
          this.animandoExito = false;
          this.verificando = false;
          this.pinIngresado = '';
          this.cdr.detectChanges();
        }, 780);
      },
      error: err => {
        this.errorPin = true;
        if (err?.status === 429) {
          this.mensajeErrorPin = 'Demasiados intentos. Espere unos minutos e intente de nuevo.';
        } else if (err?.status === 0) {
          this.mensajeErrorPin = 'No hay conexión con el servidor.';
        } else {
          this.mensajeErrorPin = 'PIN incorrecto. Intente nuevamente.';
        }
        this.verificando = false;
        setTimeout(() => {
          this.pinIngresado = '';
          this.cdr.detectChanges();
        }, 450);
        this.cdr.detectChanges();
      }
    });
  }

  bloquearAhora() {
    this.auth.cerrarSesion();
    this.mostrandoModalPin = false;
    this.animandoExito = false;
    this.desbloqueado = false;
    this.pinIngresado = '';
    this.cdr.detectChanges();
  }

  guardarNuevoPin() {
    const limpio = (this.nuevoPinTemp ?? '').trim();
    if (!/^\d{4}$/.test(limpio)) {
      this.mensajeCambioPin = 'El PIN debe ser de exactamente 4 números.';
      return;
    }
    this.auth.cambiarPin(limpio).subscribe({
      next: () => {
        this.mensajeCambioPin = '✓ PIN actualizado en el servidor.';
        this.nuevoPinTemp = '';
        this.cdr.detectChanges();
      },
      error: () => {
        this.mensajeCambioPin = 'No se pudo actualizar el PIN. Intente de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }
}
