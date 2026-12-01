import { Injectable } from '@angular/core';

export interface DatosImpresionPdf {
  formatoHoja: 'recetario' | 'carta';
  modoSoloMembrete: boolean;
  esInformePuro: boolean;
  nombrePaciente: string;
  edad?: number;
  fechaDdMmYyyy: string;
  fechaFormateadaLarga: string;
  tensionArterial: string;
  pesoImpreso: string;
  textoReceta?: string;
  textoCitaMedica?: string;
  textoEstudio?: string;
  textoNotaMedica?: string;
  diagnostico?: string;
  textoInforme?: string;
}

@Injectable({ providedIn: 'root' })
export class PrintPdfService {
  private iframeImpresion?: HTMLIFrameElement;
  private ultimoBlobUrl?: string;

  private readonly EMBLEMA_SVG = `
    <svg viewBox="0 0 200 200" width="600" height="600" xmlns="http://www.w3.org/2000/svg">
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
    </svg>`;

  private cacheLogoPng?: string;
  private cacheWatermarkPng?: string;

  private async obtenerImagenesEmblema(): Promise<{ logo: string; watermark: string }> {
    if (this.cacheLogoPng && this.cacheWatermarkPng) {
      return { logo: this.cacheLogoPng, watermark: this.cacheWatermarkPng };
    }

    const svgBlob = new Blob([this.EMBLEMA_SVG.trim()], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = err => reject(err);
        el.src = url;
      });

      // 1) Emblema nítido a 600x600 px (~700 DPI en papel)
      const cLogo = document.createElement('canvas');
      cLogo.width = 600;
      cLogo.height = 600;
      const ctxLogo = cLogo.getContext('2d')!;
      ctxLogo.fillStyle = '#ffffff';
      ctxLogo.fillRect(0, 0, 600, 600);
      ctxLogo.drawImage(img, 0, 0, 600, 600);
      this.cacheLogoPng = cLogo.toDataURL('image/png');

      // 2) Marca de agua sutil sobre fondo blanco puro (compatible con cualquier impresora)
      const cWm = document.createElement('canvas');
      cWm.width = 600;
      cWm.height = 600;
      const ctxWm = cWm.getContext('2d')!;
      ctxWm.fillStyle = '#ffffff';
      ctxWm.fillRect(0, 0, 600, 600);
      ctxWm.globalAlpha = 0.045;
      ctxWm.drawImage(img, 0, 0, 600, 600);
      this.cacheWatermarkPng = cWm.toDataURL('image/png');

      return { logo: this.cacheLogoPng, watermark: this.cacheWatermarkPng };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /**
   * Genera un documento PDF vectorial nativo (tamaño Letter exacto) y lanza el diálogo
   * de impresión de PDF de Chrome/Edge. Al imprimir como PDF nativo, el navegador
   * JAMÁS agrega encabezados ni pies de página (fecha, hora, localhost ni 1/1).
   */
  async imprimirSinEncabezadosNavegador(datos: DatosImpresionPdf): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'letter',
      compress: true
    });

    if (datos.formatoHoja === 'recetario') {
      this.dibujarRecetaPreimpresa(doc, datos);
    } else {
      const imgs = await this.obtenerImagenesEmblema();
      this.dibujarHojaCartaConMembrete(doc, datos, imgs.logo, imgs.watermark);
    }

    // Inserta acción nativa de auto-impresión en el catálogo PDF
    doc.autoPrint();

    const pdfBlob = doc.output('blob');
    if (this.ultimoBlobUrl) {
      URL.revokeObjectURL(this.ultimoBlobUrl);
    }
    const blobUrl = URL.createObjectURL(pdfBlob);
    this.ultimoBlobUrl = blobUrl;

    const esFirefoxOSafariMovil =
      /Firefox/i.test(navigator.userAgent) ||
      (/Safari/i.test(navigator.userAgent) && !/Chrome|Chromium|Edg/i.test(navigator.userAgent));

    if (esFirefoxOSafariMovil) {
      window.open(blobUrl, '_blank');
      return;
    }

    if (!this.iframeImpresion) {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.border = '0';
      iframe.style.opacity = '0.01';
      iframe.style.pointerEvents = 'none';
      iframe.setAttribute('aria-hidden', 'true');
      document.body.appendChild(iframe);
      this.iframeImpresion = iframe;
    }

    this.iframeImpresion.src = blobUrl;
  }

  // ===========================================================================
  // MODO 1: RECETARIO PREIMPRESO (SIN MEMBRETE, SIN PIE Y SIN FECHA)
  // ===========================================================================
  private dibujarRecetaPreimpresa(doc: any, d: DatosImpresionPdf): void {
    doc.setTextColor(0, 0, 0);

    // Renglón 1: Nombre del paciente (x=38mm, y=36.5mm) y Edad (x=159mm) — SIN FECHA
    doc.setFont('helvetica', 'bolditalic');
    doc.setFontSize(10.5);

    if (d.nombrePaciente.trim()) {
      const lineasNombre = doc.splitTextToSize(d.nombrePaciente.trim(), 104);
      doc.text(lineasNombre[0], 38, 36.5);
    }

    if (d.edad) {
      doc.text(`${d.edad} a`, 159, 36.5, { align: 'center' });
    }

    let cursorY = 44.5;

    // Renglón 2: Signos vitales (solo si se capturaron)
    const partesVitales: string[] = [];
    if (d.tensionArterial.trim()) partesVitales.push(`Ta ${d.tensionArterial.trim()}`);
    if (d.pesoImpreso.trim()) partesVitales.push(`Peso ${d.pesoImpreso.trim()}`);

    if (partesVitales.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(partesVitales.join('      '), 198, cursorY, { align: 'right' });
      cursorY += 5.5;
    } else {
      cursorY = 46;
    }

    // Armar bloques imprimibles dentro del recetario (límite inferior: 117 mm)
    const xIzq = 23.5;
    const anchoUtil = 174.5;
    const limiteInferiorY = 117;

    interface BloqueTexto {
      texto: string;
      negrita?: boolean;
    }
    const bloques: BloqueTexto[] = [];

    if (d.textoReceta?.trim()) {
      bloques.push({ texto: d.textoReceta.trim(), negrita: false });
    }
    if (d.textoCitaMedica?.trim()) {
      bloques.push({ texto: d.textoCitaMedica.trim(), negrita: true });
    }
    if (d.textoEstudio?.trim()) {
      bloques.push({ texto: d.textoEstudio.trim(), negrita: false });
    }
    if (d.textoNotaMedica?.trim()) {
      bloques.push({ texto: d.textoNotaMedica.trim(), negrita: false });
    }
    if (d.diagnostico?.trim()) {
      bloques.push({ texto: `DIAGNÓSTICO (IDx): ${d.diagnostico.trim()}`, negrita: true });
    }

    if (bloques.length === 0) return;

    // Auto-ajuste de tamaño de fuente (10.5pt -> 9.2pt -> 8.2pt) para que nunca rebase el recetario
    let fontSize = 10.5;
    let altoLinea = 4.6;
    let sepBloques = 2.2;

    for (const intento of [
      { pt: 10.5, lh: 4.6, gap: 2.2 },
      { pt: 9.5, lh: 4.1, gap: 1.8 },
      { pt: 8.5, lh: 3.6, gap: 1.4 },
      { pt: 7.8, lh: 3.3, gap: 1.0 }
    ]) {
      doc.setFontSize(intento.pt);
      let altoEstimado = 0;
      for (const b of bloques) {
        const renglones = doc.splitTextToSize(b.texto, anchoUtil);
        altoEstimado += renglones.length * intento.lh + intento.gap;
      }
      fontSize = intento.pt;
      altoLinea = intento.lh;
      sepBloques = intento.gap;
      if (cursorY + altoEstimado <= limiteInferiorY) break;
    }

    doc.setFontSize(fontSize);
    for (const b of bloques) {
      doc.setFont('helvetica', b.negrita ? 'bold' : 'normal');
      const renglones: string[] = doc.splitTextToSize(b.texto, anchoUtil);
      for (const r of renglones) {
        if (cursorY > limiteInferiorY) break;
        doc.text(r, xIzq, cursorY);
        cursorY += altoLinea;
      }
      cursorY += sepBloques;
    }
  }

  // ===========================================================================
  // MODO 2: HOJA CARTA CON EL NUEVO MEMBRETE AZUL MARINO Y COBRE
  // ===========================================================================
  private dibujarMembreteYPieCarta(
    doc: any,
    logoDataUrl: string,
    watermarkDataUrl: string,
    incluirFirmaAtentamente: boolean
  ): void {
    const xIzq = 18;
    const xDer = 197.9;

    // 1. Marca de agua central sutil (68 x 68 mm)
    doc.addImage(watermarkDataUrl, 'PNG', (215.9 - 68) / 2, 105, 68, 68, undefined, 'FAST');

    // 2. Emblema circular superior izquierdo (23 x 23 mm)
    doc.addImage(logoDataUrl, 'PNG', xIzq, 13, 23, 23, undefined, 'FAST');

    // 3. Bloque central de identidad médica
    const xTexto = 45;

    // Eyebrow: ESPECIALISTA EN (cobre) + NEUROCIRUGÍA (gris pizarra)
    const charSpacePt = 1.15;
    const ptToMm = 25.4 / 72;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(207, 114, 60); // #cf723c
    const txtEsp = 'ESPECIALISTA EN ';
    doc.text(txtEsp, xTexto, 18.2, { charSpace: charSpacePt });

    const anchoEsp = doc.getTextWidth(txtEsp) + txtEsp.length * charSpacePt * ptToMm;
    doc.setTextColor(85, 98, 112); // #556270
    doc.text('NEUROCIRUGÍA', xTexto + anchoEsp, 18.2, { charSpace: charSpacePt });

    // Nombre del Doctor
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16.2);
    doc.setTextColor(13, 31, 54); // #0d1f36
    doc.text('Dr. David Antonio Gaxiola Gaxiola', xTexto, 24.6);

    // Instituciones y Certificación
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59); // #1e293b
    doc.text('Universidad Autónoma de Guadalajara  ·  Centro Médico Nacional del Noreste', xTexto, 29.5);
    doc.text('Certificado por el Consejo Mexicano de Cirugía Neurológica No. 498', xTexto, 33.7);

    // 4. Línea divisoria vertical derecha + Cédulas y Consultorio 10-E
    const xDiv = 156.5;
    doc.setDrawColor(71, 85, 105); // #475569
    doc.setLineWidth(0.4);
    doc.line(xDiv, 16.2, xDiv, 34.2);

    const xCredLbl = 160.2;
    const filasCred = [
      { lbl: 'CED. PROF.', val: '1909265', y: 20.2 },
      { lbl: 'CED. ESP.', val: '3270114', y: 25.7 },
      { lbl: 'CONSULTORIO', val: '10-E', y: 31.2 }
    ];

    for (const f of filasCred) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 41, 59);
      doc.text(f.lbl, xCredLbl, f.y);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.setTextColor(13, 31, 54);
      doc.text(f.val, xDer, f.y, { align: 'right' });
    }

    // 5. Bloque de firma ATENTAMENTE (solo cuando hay contenido clínico, NO en hoja membretada en blanco)
    if (incluirFirmaAtentamente) {
      const xCentro = 215.9 / 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(85, 98, 112);
      doc.text('A T E N T A M E N T E', xCentro, 239, { align: 'center', charSpace: 0.6 });

      doc.setDrawColor(71, 85, 105);
      doc.setLineWidth(0.35);
      doc.line(xCentro - 30, 250.5, xCentro + 30, 250.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(13, 31, 54);
      doc.text('Dr. David Antonio Gaxiola Gaxiola', xCentro, 255, { align: 'center' });

      doc.setFontSize(7.6);
      doc.setTextColor(207, 114, 60);
      doc.text('ESPECIALISTA EN NEUROCIRUGÍA', xCentro, 258.5, { align: 'center', charSpace: 0.4 });
    }

    // 6. Barra inferior de dirección (Consultorio 10-E y Tel sin 01)
    const yLineaPie = 262.5;
    doc.setDrawColor(203, 213, 225); // #cbd5e1
    doc.setLineWidth(0.35);
    doc.line(xIzq, yLineaPie, xDer, yLineaPie);

    // Detalle cobre a la izquierda
    doc.setDrawColor(217, 114, 54); // #d97236
    doc.setLineWidth(0.65);
    doc.line(xIzq, yLineaPie, xIzq + 22, yLineaPie);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(30, 41, 59);
    doc.text(
      'Av. Reforma No. 56, 10° Piso, Consultorio 10-E  ·  Fracc. Gámez  ·  Irapuato, Gto.',
      xIzq,
      266.8
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(13, 31, 54);
    doc.text('Tel. (462) 624 4355', xDer, 266.8, { align: 'right' });
  }

  private dibujarHojaCartaConMembrete(
    doc: any,
    d: DatosImpresionPdf,
    logoDataUrl: string,
    watermarkDataUrl: string
  ): void {
    const incluirFirma = !d.modoSoloMembrete;
    this.dibujarMembreteYPieCarta(doc, logoDataUrl, watermarkDataUrl, incluirFirma);

    // Si es Solo Hoja Membretada en blanco, terminamos aquí (100% limpia en el centro)
    if (d.modoSoloMembrete) {
      return;
    }

    const xIzq = 18;
    const xDer = 197.9;
    const anchoUtil = xDer - xIzq;
    const limiteSaltoPaginaY = 232;
    let cursorY = 44;

    const asegurarEspacio = (altoNecesario: number) => {
      if (cursorY + altoNecesario > limiteSaltoPaginaY) {
        doc.addPage('letter', 'portrait');
        this.dibujarMembreteYPieCarta(doc, logoDataUrl, watermarkDataUrl, true);
        cursorY = 44;
      }
    };

    doc.setTextColor(0, 0, 0);

    if (d.esInformePuro) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Irapuato, Gto., a ${d.fechaFormateadaLarga}`, xDer, cursorY, { align: 'right' });
      cursorY += 7;

      doc.text('A quien corresponda', xIzq, cursorY);
      cursorY += 6.5;

      if (d.nombrePaciente.trim()) {
        const prefijo = 'Informe Médico del paciente: ';
        doc.setFont('helvetica', 'normal');
        doc.text(prefijo, xIzq, cursorY);
        const wPref = doc.getTextWidth(prefijo);
        doc.setFont('helvetica', 'bolditalic');
        doc.text(d.nombrePaciente.trim(), xIzq + wPref, cursorY);
        cursorY += 7.5;
      }
    } else {
      // Cabecera estándar con fecha DD-MM-YYYY
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(10.5);

      if (d.nombrePaciente.trim()) {
        doc.text(d.nombrePaciente.trim(), xIzq, cursorY);
      }

      const derechaPartes: string[] = [];
      if (d.edad) derechaPartes.push(`${d.edad} a`);
      if (d.fechaDdMmYyyy) derechaPartes.push(d.fechaDdMmYyyy);
      if (derechaPartes.length > 0) {
        doc.text(derechaPartes.join('      '), xDer, cursorY, { align: 'right' });
      }
      cursorY += 5.5;

      const vitales: string[] = [];
      if (d.tensionArterial.trim()) vitales.push(`Ta ${d.tensionArterial.trim()}`);
      if (d.pesoImpreso.trim()) vitales.push(`Peso ${d.pesoImpreso.trim()}`);
      if (vitales.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.text(vitales.join('      '), xDer, cursorY, { align: 'right' });
        cursorY += 5.5;
      }
      cursorY += 2;
    }

    const imprimirSeccion = (encabezado: string | null, contenido: string, negrita = false, fontPt = 10.2) => {
      const limpio = contenido.trim();
      if (!limpio) return;

      if (encabezado) {
        asegurarEspacio(10);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.2);
        doc.setTextColor(13, 31, 54);
        doc.text(encabezado, xIzq, cursorY);
        cursorY += 4.8;
      }

      doc.setFont('helvetica', negrita ? 'bold' : 'normal');
      doc.setFontSize(fontPt);
      doc.setTextColor(0, 0, 0);

      const parrafos = limpio.split('\n');
      for (const p of parrafos) {
        if (!p.trim()) {
          cursorY += 3;
          continue;
        }
        const lineas: string[] = doc.splitTextToSize(p, anchoUtil);
        for (const l of lineas) {
          asegurarEspacio(5);
          doc.text(l, xIzq, cursorY);
          cursorY += 4.8;
        }
      }
      cursorY += 3;
    };

    const multiplesSecciones =
      [d.textoReceta, d.textoCitaMedica, d.textoEstudio, d.textoNotaMedica, d.textoInforme]
        .filter(x => !!(x && x.trim())).length > 1;

    if (d.textoReceta?.trim()) {
      imprimirSeccion(null, d.textoReceta, false, 10.5);
    }
    if (d.textoCitaMedica?.trim()) {
      imprimirSeccion(null, d.textoCitaMedica, true, 10.5);
    }
    if (d.textoEstudio?.trim()) {
      imprimirSeccion(multiplesSecciones ? 'ESTUDIO SOLICITADO:' : null, d.textoEstudio, false, 10.5);
    }
    if (d.textoNotaMedica?.trim()) {
      imprimirSeccion(multiplesSecciones ? 'NOTA MÉDICA / EVOLUCIÓN:' : null, d.textoNotaMedica, false, 10.2);
    }
    if (d.diagnostico?.trim()) {
      imprimirSeccion(null, `DIAGNÓSTICO (IDx): ${d.diagnostico.trim()}`, true, 10.2);
    }
    if (d.textoInforme?.trim()) {
      imprimirSeccion(!d.esInformePuro && multiplesSecciones ? 'INFORME MÉDICO:' : null, d.textoInforme, false, 10);
    }
  }
}
