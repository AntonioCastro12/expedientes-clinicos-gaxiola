using System.Diagnostics;
using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using ExpedientesMedicos.Core.Models;
using ExpedientesMedicos.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using OpenMcdf;

namespace ExpedientesMedicos.Infrastructure.Services;

/// <summary>
/// Servicio de migración de archivos .odt (OpenOffice), .docx y .doc al patrón del Dr. Gaxiola.
/// Soporta tanto el formato de cartas de consulta (3.5, 4.0, 4.5, 5.0) como Informes Médicos 2.
/// </summary>
public class DocxMigrationService
{
    private readonly AppDbContext _db;

    // Regex para detectar inicio de registro en formato carta copia:
    // Soporta iniciales con punto (Ma., J., M.), espacios variables y fechas DD-MM-YYYY o DD/MM/YYYY
    private static readonly Regex RegexCabecera = new(
        @"^\s*([a-záéíóúüñA-ZÁÉÍÓÚÜÑ][a-záéíóúüñA-ZÁÉÍÓÚÜÑ\s\.,'-]{2,}?)\s*(\d{1,3})\s*[aA]\s*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\s*$",
        RegexOptions.Compiled);

    // Regex para inicio de informe médico: "Irapuato, Gto., a 26 de Julio de 2007"
    private static readonly Regex RegexFechaInforme = new(
        @"Irapuato\s*,?\s*Gto\.?\s*,?\s*(?:a\s*)?(\d{1,2})\s*de\s*([a-zA-ZáéíóúÁÉÍÓÚ]+)\s*(?:de|del)\s*(\d{4})",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    // Regex para extraer nombre de paciente en Informes Médicos (encabezados o inmerso en el texto)
    private static readonly Regex RegexPacienteInformeLinea = new(
        @"(?m)^\s*(?:Informe\s+M[eé]dico\s+de(?:l|\s+la)\s+(?:paciente|ni[ñn]o|ni[ñn]a)|Resumen\s+cl[ií]nico\s+de(?:l|\s+la)\s+paciente|Nombre|Paciente)\s*[:\.\-]?\s*([A-ZÁÉÍÓÚÜÑa-záéíóúüñ][A-ZÁÉÍÓÚÜÑa-záéíóúüñ\s\.]{3,65}?)(?=\s+Edad|\s+Fecha|\s+Sexo|\r|\n|$)",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    private static readonly Regex RegexPacienteInformeCuerpo = new(
        @"(?:RESUMEN\s+CL[IÍ]NICO\s+de(?:l|\s+la)\s+paciente|INFORME\s+M[EÉ]DICO\s+de(?:l|\s+la)\s+(?:paciente|ni[ñn]o|ni[ñn]a)|(?:atend[ií]|atendido|atiendo|atendi[oó]|intervino|intervenir|evaluado|revis[eé]|revisado|certifico\s+que|constar\s+que|informar\s+que|hospitalizar|prestada|salud|conozco)[^.\n]{0,70}?\b(?:al|a\s+la|a\s+el|del|de\s+la|que\s+el|que\s+la)\s+(?:paciente|ni[ñn]o|ni[ñn]a|joven|se[ñn]or|se[ñn]ora|sr\.?|sra\.?|srita\.?|c\.?))\s*:?\s*([A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑa-záéíóúüñ\.]{1,}(?:\s+(?:de\s+los\s+|de\s+la\s+|de\s+|del\s+|viuda\s+de\s+)?[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑa-záéíóúüñ\.]{1,}){1,5})",
        RegexOptions.Compiled);

    private static readonly Regex RegexPacienteMayusculasEnTexto = new(
        @"\b(?:paciente|ni[ñn]o|ni[ñn]a|joven|se[ñn]or|se[ñn]ora|sr\.?|sra\.?|srita\.?|c\.?)\s*([A-ZÁÉÍÓÚÜÑ]{2,}(?:\.?[A-ZÁÉÍÓÚÜÑ]*)(?:\s+(?:DE\s+LOS\s+|DE\s+LA\s+|DE\s+|DEL\s+|viuda\s+de\s+)?[A-ZÁÉÍÓÚÜÑ]{2,})+)",
        RegexOptions.Compiled);

    private static readonly Regex RegexEdadInforme = new(
        @"(\d{1,3})\s*a[ñn]os\s+de\s+edad",
        RegexOptions.Compiled | RegexOptions.IgnoreCase);

    // Regex para TA y Peso: "Ta 125/80Peso 67.2 kg"
    private static readonly Regex RegexTA = new(
        @"T[aA]\s*([\d/]+)", RegexOptions.Compiled | RegexOptions.IgnoreCase);
    private static readonly Regex RegexPeso = new(
        @"Peso\s*([\d.,]+)\s*kg", RegexOptions.Compiled | RegexOptions.IgnoreCase);

    // Regex para diagnóstico: "IDx: ..." o "IDX: ..."
    private static readonly Regex RegexDiagnostico = new(
        @"ID[xX]:\s*(.+?)(?=PLAN:|$)", RegexOptions.Compiled | RegexOptions.Singleline);

    // Fecha de nacimiento o cumpleaños: "Fecha de nacimiento: DD-MM-YYYY" o "cumpleaños 30-12-1991"
    private static readonly Regex RegexFechaNac = new(
        @"(?:[Ff]echa de [Nn]acimiento|[Cc]umplea[ñn]os)[:\s]*(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})",
        RegexOptions.Compiled);

    // Teléfono o celular explícito en texto (evitando fechas DD-MM-YYYY y teléfono del consultorio)
    private static readonly Regex RegexTelefono = new(
        @"(?:[Tt]el(?:[ée]fono|\.)?|[Cc]el(?:ular|\.)?)[:\s]*(\+?[\d][\d\s\-\(\)]{6,14}\d)",
        RegexOptions.Compiled);

    private static readonly Regex RegexFechaSimple = new(
        @"^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$",
        RegexOptions.Compiled);

    private static readonly Dictionary<string, int> MesesEspanol = new(StringComparer.OrdinalIgnoreCase)
    {
        ["enero"] = 1, ["febrero"] = 2, ["marzo"] = 3, ["abril"] = 4,
        ["mayo"] = 5, ["junio"] = 6, ["julio"] = 7, ["agosto"] = 8,
        ["septiembre"] = 9, ["setiembre"] = 9, ["octubre"] = 10,
        ["noviembre"] = 11, ["diciembre"] = 12
    };

    public DocxMigrationService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<MigrationResult> MigrarArchivoAsync(string rutaArchivo, string? nombreArchivoOriginal = null)
    {
        var nombreFuente = Path.GetFileName(nombreArchivoOriginal ?? rutaArchivo);
        var result = new MigrationResult { Archivo = nombreFuente };

        var ext = Path.GetExtension(rutaArchivo).ToLowerInvariant();
        var lineas = ext switch
        {
            ".odt" => ExtraerLineasDeOdt(rutaArchivo),
            ".doc" => ExtraerLineasDeDocNativo(rutaArchivo),
            _ => ExtraerLineasDeDocx(rutaArchivo)
        };

        // Cargar pacientes existentes en memoria para búsqueda instantánea
        var pacientesExistentes = await _db.Pacientes
            .Include(p => p.Consultas)
            .ToListAsync();

        var mapaPacientes = new Dictionary<string, Paciente>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in pacientesExistentes)
        {
            var clave = NormalizarEspacios(p.NombreCompleto);
            if (!mapaPacientes.ContainsKey(clave))
                mapaPacientes[clave] = p;
        }

        var bloques = SegmentarEnBloques(lineas);
        if (bloques.Count > 0)
        {
            result.TotalBloques = bloques.Count;
            foreach (var bloque in bloques)
            {
                try
                {
                    ProcesarBloque(bloque, nombreFuente, result, mapaPacientes);
                }
                catch (Exception ex)
                {
                    var encabezado = bloque.FirstOrDefault() ?? "";
                    result.Errores.Add($"Error en bloque '{encabezado[..Math.Min(60, encabezado.Length)]}': {ex.Message}");
                }
            }
        }
        else
        {
            // Formato Informes Médicos 2
            var informes = SegmentarInformesMedicos(lineas);
            result.TotalBloques = informes.Count;
            var indice = 1;
            foreach (var informe in informes)
            {
                try
                {
                    ProcesarInformeMedico(informe, nombreFuente, indice++, result, mapaPacientes);
                }
                catch (Exception ex)
                {
                    result.Errores.Add($"Error en informe #{indice}: {ex.Message}");
                }
            }
        }

        await _db.SaveChangesAsync();
        return result;
    }

    public async Task<MigrationResult> MigrarArchivoConConversionAsync(string rutaArchivo, string? nombreArchivoOriginal = null)
    {
        var ext = Path.GetExtension(rutaArchivo).ToLowerInvariant();
        var nombreFuente = nombreArchivoOriginal ?? Path.GetFileName(rutaArchivo);

        if (ext is ".docx" or ".odt")
            return await MigrarArchivoAsync(rutaArchivo, nombreFuente);

        if (ext != ".doc")
            throw new InvalidOperationException("Solo se admiten archivos .odt (OpenOffice), .docx y .doc.");

        // 1. Intentar lectura nativa en C# puro (sin necesitar Word ni LibreOffice — funciona en la nube)
        try
        {
            return await MigrarArchivoAsync(rutaArchivo, nombreFuente);
        }
        catch
        {
            // 2. Respaldo: intentar conversión con LibreOffice o Word si el formato .doc no era OLE2 estándar
            var output = Path.Combine(Path.GetTempPath(), "expedientes-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(output);
            try
            {
                var convertido = await ConvertirDocADocxAsync(rutaArchivo, output);
                return await MigrarArchivoAsync(convertido, nombreFuente);
            }
            finally
            {
                if (Directory.Exists(output))
                    Directory.Delete(output, true);
            }
        }
    }

    /// <summary>
    /// Lector nativo en C# puro para archivos binarios Word 97-2003 (.doc / OLE2 Compound File).
    /// Extrae el texto exacto desde la Piece Table (CLX) sin requerir Microsoft Word ni LibreOffice.
    /// </summary>
    private static List<string> ExtraerLineasDeDocNativo(string rutaArchivo)
    {
        Encoding.RegisterProvider(CodePagesEncodingProvider.Instance);

        // Si el archivo .doc en realidad es un .docx renombrado (inicia con firma ZIP 'PK')
        var cabecera = new byte[4];
        using (var fs = File.OpenRead(rutaArchivo))
        {
            _ = fs.Read(cabecera, 0, 4);
        }
        if (cabecera[0] == 0x50 && cabecera[1] == 0x4B)
        {
            return ExtraerLineasDeDocx(rutaArchivo);
        }

        using var cf = new CompoundFile(rutaArchivo);
        var wordStream = cf.RootStorage.GetStream("WordDocument");
        var wordBytes = wordStream.GetData();

        if (wordBytes.Length < 0x0200)
            throw new InvalidOperationException("El archivo .doc está vacío o dañado.");

        var flags = BitConverter.ToUInt16(wordBytes, 0x000A);
        var use1Table = (flags & 0x0200) != 0;
        var tableStreamName = use1Table ? "1Table" : "0Table";
        var tableBytes = cf.RootStorage.GetStream(tableStreamName).GetData();

        var ccpText = BitConverter.ToInt32(wordBytes, 0x004C);
        var fcClx = BitConverter.ToUInt32(wordBytes, 0x01A2);
        var lcbClx = BitConverter.ToUInt32(wordBytes, 0x01A6);

        var pos = (int)fcClx;
        var clxEnd = Math.Min(tableBytes.Length, pos + (int)lcbClx);

        // Saltar registros Grpprl (tipo 0x01) hasta encontrar Pcdt (tipo 0x02)
        while (pos < clxEnd && tableBytes[pos] == 0x01)
        {
            var cbGrpprl = BitConverter.ToUInt16(tableBytes, pos + 1);
            pos += 3 + cbGrpprl;
        }

        if (pos >= clxEnd || tableBytes[pos] != 0x02)
            throw new InvalidOperationException("No se encontró la tabla de texto (Pcdt) en el archivo .doc.");

        pos++;
        var lcbPcdt = BitConverter.ToUInt32(tableBytes, pos);
        pos += 4;

        var pieceCount = (int)((lcbPcdt - 4) / 12);
        var cps = new uint[pieceCount + 1];
        for (int i = 0; i <= pieceCount; i++)
        {
            cps[i] = BitConverter.ToUInt32(tableBytes, pos + i * 4);
        }

        var pcdOffset = pos + (pieceCount + 1) * 4;
        var win1252 = Encoding.GetEncoding(1252);
        var sb = new StringBuilder(Math.Max(1024, ccpText));

        for (int i = 0; i < pieceCount; i++)
        {
            var cpStart = cps[i];
            var cpEnd = cps[i + 1];
            if (cpStart >= (uint)ccpText) break;
            if (cpEnd > (uint)ccpText) cpEnd = (uint)ccpText;

            var charCount = (int)(cpEnd - cpStart);
            if (charCount <= 0) continue;

            var fcRaw = BitConverter.ToUInt32(tableBytes, pcdOffset + i * 8 + 2);
            var isAnsi = (fcRaw & 0x40000000) != 0;

            if (isAnsi)
            {
                var byteOffset = (int)((fcRaw & 0x3FFFFFFF) / 2);
                var len = Math.Min(charCount, wordBytes.Length - byteOffset);
                if (byteOffset >= 0 && len > 0)
                    sb.Append(win1252.GetString(wordBytes, byteOffset, len));
            }
            else
            {
                var byteOffset = (int)fcRaw;
                var byteLen = Math.Min(charCount * 2, wordBytes.Length - byteOffset);
                if (byteOffset >= 0 && byteLen > 1)
                    sb.Append(Encoding.Unicode.GetString(wordBytes, byteOffset, byteLen));
            }
        }

        // Limpiar códigos de control especiales de Word (.doc) manteniendo saltos de línea y tabuladores
        var texto = sb.ToString()
            .Replace('\t', ' ')
            .Replace('\x0B', '\n')
            .Replace('\x0C', '\n')
            .Replace('\x07', '\n')
            .Replace('\r', '\n');

        var lineas = new List<string>();
        foreach (var rawLinea in texto.Split('\n'))
        {
            var limpia = new string(rawLinea.Where(ch => !char.IsControl(ch)).ToArray());
            lineas.Add(limpia);
        }
        return lineas;
    }

    private static async Task<string> ConvertirDocADocxAsync(string rutaArchivo, string outputDir)
    {
        var rutaCompleta = Path.GetFullPath(rutaArchivo);
        var esperado = Path.Combine(outputDir, Path.GetFileNameWithoutExtension(rutaArchivo) + ".docx");

        var candidatosSoffice = new[]
        {
            Environment.GetEnvironmentVariable("LIBREOFFICE_PATH"),
            @"C:\Program Files\LibreOffice\program\soffice.exe",
            @"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
            @"C:\Program Files (x86)\OpenOffice 4\program\soffice.exe",
            @"C:\Program Files\OpenOffice 4\program\soffice.exe",
            "soffice"
        }.Where(p => !string.IsNullOrWhiteSpace(p)).Cast<string>();

        foreach (var bin in candidatosSoffice)
        {
            if (bin != "soffice" && !File.Exists(bin)) continue;
            try
            {
                var start = new ProcessStartInfo(bin, $"--headless --convert-to docx --outdir \"{outputDir}\" \"{rutaCompleta}\"")
                {
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardError = true,
                    RedirectStandardOutput = true
                };
                using var process = Process.Start(start);
                if (process != null)
                {
                    await process.WaitForExitAsync();
                    if (process.ExitCode == 0 && File.Exists(esperado))
                        return esperado;
                }
            }
            catch
            {
                // Intentar siguiente método
            }
        }

        if (OperatingSystem.IsWindows())
        {
            var scriptPath = Path.Combine(outputDir, "convert.ps1");
            var script = """
                param([string]$InPath, [string]$OutPath)
                $ErrorActionPreference = 'Stop'
                $word = New-Object -ComObject Word.Application
                try {
                    $word.Visible = $false
                    $word.DisplayAlerts = 0
                    $doc = $word.Documents.Open($InPath, $false, $true)
                    $doc.SaveAs2($OutPath, 16)
                    $doc.Close($false)
                } finally {
                    try { $word.Quit() } catch {}
                    try { [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null } catch {}
                }
                """;
            await File.WriteAllTextAsync(scriptPath, script, Encoding.UTF8);

            var psi = new ProcessStartInfo("powershell", $"-NoProfile -NonInteractive -ExecutionPolicy Bypass -File \"{scriptPath}\" -InPath \"{rutaCompleta}\" -OutPath \"{esperado}\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardError = true,
                RedirectStandardOutput = true
            };
            using var proc = Process.Start(psi);
            if (proc != null)
            {
                await proc.WaitForExitAsync();
                if (proc.ExitCode == 0 && File.Exists(esperado))
                    return esperado;
            }
        }

        throw new InvalidOperationException("No se pudo convertir el archivo .doc. Instala LibreOffice o Microsoft Word en el equipo.");
    }

    private static List<string> ExtraerLineasDeDocx(string rutaArchivo)
    {
        var lineas = new List<string>();

        using var doc = WordprocessingDocument.Open(rutaArchivo, false);
        var body = doc.MainDocumentPart?.Document?.Body;
        if (body == null) return lineas;

        foreach (var para in body.Descendants<Paragraph>())
        {
            var sb = new StringBuilder();
            foreach (var elem in para.Descendants())
            {
                if (elem is Text text)
                    sb.Append(text.Text);
                else if (elem is TabChar)
                    sb.Append(' ');
                else if (elem is Break)
                    sb.Append('\n');
            }

            foreach (var subLinea in sb.ToString().Split('\n'))
                lineas.Add(subLinea.TrimEnd('\r'));
        }

        return lineas;
    }

    private static List<string> ExtraerLineasDeOdt(string rutaArchivo)
    {
        var lineas = new List<string>();
        using var archive = ZipFile.OpenRead(rutaArchivo);
        var contentEntry = archive.GetEntry("content.xml")
            ?? throw new InvalidOperationException("El archivo .odt no contiene content.xml válido.");

        using var stream = contentEntry.Open();
        var xdoc = XDocument.Load(stream);
        XNamespace textNs = "urn:oasis:names:tc:opendocument:xmlns:text:1.0";

        foreach (var para in xdoc.Descendants().Where(e => e.Name == textNs + "p" || e.Name == textNs + "h"))
        {
            if (para.Ancestors().Any(a => a.Name == textNs + "p" || a.Name == textNs + "h"))
                continue;

            var sb = new StringBuilder();
            ExtraerTextoOdtNodo(para, textNs, sb);
            foreach (var subLinea in sb.ToString().Split('\n'))
                lineas.Add(subLinea.TrimEnd('\r'));
        }

        return lineas;
    }

    private static void ExtraerTextoOdtNodo(XElement elemento, XNamespace textNs, StringBuilder sb)
    {
        foreach (var node in elemento.Nodes())
        {
            if (node is XText xText)
            {
                sb.Append(xText.Value);
            }
            else if (node is XElement child)
            {
                if (child.Name == textNs + "s")
                {
                    var countAttr = child.Attribute(textNs + "c")?.Value;
                    var count = int.TryParse(countAttr, out var c) && c > 0 ? c : 1;
                    sb.Append(' ', count);
                }
                else if (child.Name == textNs + "tab")
                {
                    sb.Append(' ');
                }
                else if (child.Name == textNs + "line-break")
                {
                    sb.Append('\n');
                }
                else
                {
                    ExtraerTextoOdtNodo(child, textNs, sb);
                }
            }
        }
    }

    private static List<List<string>> SegmentarEnBloques(List<string> lineas)
    {
        var bloques = new List<List<string>>();
        List<string>? bloqueActual = null;

        foreach (var linea in lineas)
        {
            if (RegexCabecera.IsMatch(linea))
            {
                if (bloqueActual != null && bloqueActual.Count > 0)
                    bloques.Add(bloqueActual);
                bloqueActual = new List<string> { linea };
                continue;
            }

            // Si aparece un encabezado de oficio/informe, cerrar el bloque de receta actual
            var trim = linea.Trim();
            if (trim.StartsWith("DR DAVID ANTONIO GAXIOLA", StringComparison.OrdinalIgnoreCase) ||
                (trim.Length < 80 && RegexFechaInforme.IsMatch(trim)))
            {
                if (bloqueActual != null && bloqueActual.Count > 0)
                {
                    bloques.Add(bloqueActual);
                    bloqueActual = null;
                }
                continue;
            }

            bloqueActual?.Add(linea);
        }

        if (bloqueActual != null && bloqueActual.Count > 0)
            bloques.Add(bloqueActual);

        return bloques;
    }

    private static List<List<string>> SegmentarInformesMedicos(List<string> lineas)
    {
        var informes = new List<List<string>>();
        List<string>? actual = null;

        foreach (var raw in lineas)
        {
            var linea = raw.Trim();
            if (string.IsNullOrWhiteSpace(linea) || linea == ".") continue;

            // Omitir líneas repetitivas del membrete para detectar limpio el inicio en la fecha "Irapuato, Gto..."
            if (linea.StartsWith("DR DAVID ANTONIO GAXIOLA", StringComparison.OrdinalIgnoreCase) ||
                linea.Equals("NEUROCIRUJANO", StringComparison.OrdinalIgnoreCase) ||
                linea.StartsWith("UNIVERSIDAD AUTONOMA DE GUADALAJARA", StringComparison.OrdinalIgnoreCase) ||
                linea.StartsWith("CENTRO MEDICO NACIONAL", StringComparison.OrdinalIgnoreCase) ||
                linea.StartsWith("CERTIFICADO POR EL CONSEJO MEXICANO", StringComparison.OrdinalIgnoreCase) ||
                linea.StartsWith("CP 1909265", StringComparison.OrdinalIgnoreCase) ||
                linea.StartsWith("AV. REFORMA No. 56", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (linea.Length < 80 && RegexFechaInforme.IsMatch(linea))
            {
                if (actual != null && actual.Count > 0)
                    informes.Add(actual);
                actual = new List<string>();
            }

            actual?.Add(linea);
        }

        if (actual != null && actual.Count > 0)
            informes.Add(actual);

        return informes;
    }

    private void ProcesarInformeMedico(
        List<string> lineas,
        string fuente,
        int numeroInforme,
        MigrationResult result,
        Dictionary<string, Paciente> mapaPacientes)
    {
        if (lineas.Count == 0) return;

        var fechaConsulta = new DateTime(2008, 1, 1);
        var matchFecha = RegexFechaInforme.Match(lineas[0]);
        if (matchFecha.Success &&
            int.TryParse(matchFecha.Groups[1].Value, out var dia) &&
            MesesEspanol.TryGetValue(matchFecha.Groups[2].Value.Trim(), out var mes) &&
            int.TryParse(matchFecha.Groups[3].Value, out var anio))
        {
            try { fechaConsulta = new DateTime(anio, mes, Math.Clamp(dia, 1, DateTime.DaysInMonth(anio, mes))); }
            catch { }
        }

        var textoCompleto = string.Join("\n", lineas);
        var nombrePaciente = ExtraerNombrePacienteDeInforme(textoCompleto);

        if (string.IsNullOrWhiteSpace(nombrePaciente) || nombrePaciente.Length < 4)
            nombrePaciente = $"Informe Médico #{numeroInforme} ({fechaConsulta:dd/MM/yyyy})";

        int? edad = null;
        var mEdad = RegexEdadInforme.Match(textoCompleto);
        if (mEdad.Success && int.TryParse(mEdad.Groups[1].Value, out var edadVal) && edadVal is > 0 and <= 120)
            edad = edadVal;

        if (!mapaPacientes.TryGetValue(nombrePaciente, out var paciente))
        {
            paciente = new Paciente
            {
                NombreCompleto = nombrePaciente,
                Edad = edad,
                FuenteArchivo = fuente
            };
            _db.Pacientes.Add(paciente);
            mapaPacientes[nombrePaciente] = paciente;
            result.PacientesNuevos++;
        }
        else if (edad.HasValue && !paciente.Edad.HasValue)
        {
            paciente.Edad = edad;
        }

        if (paciente.Consultas.Any(c =>
            c.FechaConsulta.Date == fechaConsulta.Date &&
            string.Equals(c.TextoCompleto?.Trim(), textoCompleto.Trim(), StringComparison.Ordinal)))
        {
            return;
        }

        var notas = string.Join("\n\n", lineas.Skip(1).Where(l =>
            !l.Equals("A T E N T A M E N T E", StringComparison.OrdinalIgnoreCase) &&
            !l.Equals("ATENTAMENTE", StringComparison.OrdinalIgnoreCase)));

        var consulta = new Consulta
        {
            Paciente = paciente,
            FechaConsulta = fechaConsulta,
            NotasClinicas = notas,
            Diagnostico = "Informe / Resumen Clínico Neurológico",
            TextoCompleto = textoCompleto,
            TipoRegistro = "Informe Médico",
            FuenteArchivo = fuente
        };

        paciente.Consultas.Add(consulta);
        _db.Consultas.Add(consulta);
        result.ConsultasImportadas++;
    }

    public static string? ExtraerNombrePacienteDeInforme(string textoCompleto)
    {
        if (string.IsNullOrWhiteSpace(textoCompleto)) return null;

        // 1. Buscar en encabezados explícitos (Nombre:, Paciente:, Informe Médico del paciente/niño/niña:)
        foreach (Match m in RegexPacienteInformeLinea.Matches(textoCompleto))
        {
            var candidato = LimpiarNombreInforme(m.Groups[1].Value);
            if (EsNombrePacienteValido(candidato))
                return candidato;
        }

        // 2. Buscar inmerso en el texto después de verbos clínicos ("atendí al paciente...", "a la señora...", "al niño...")
        foreach (Match m in RegexPacienteInformeCuerpo.Matches(textoCompleto))
        {
            var candidato = LimpiarNombreInforme(m.Groups[1].Value);
            if (EsNombrePacienteValido(candidato))
                return candidato;
        }

        // 3. Buscar patrón general "al niño/niña/paciente/señor/señora + NOMBRE EN MAYÚSCULAS" (incluso pegado sin espacio como "niñaMA. GUADALUPE")
        foreach (Match m in RegexPacienteMayusculasEnTexto.Matches(textoCompleto))
        {
            var candidato = LimpiarNombreInforme(m.Groups[1].Value);
            if (EsNombrePacienteValido(candidato))
                return candidato;
        }

        return null;
    }

    private static bool EsNombrePacienteValido(string? nombre)
    {
        if (string.IsNullOrWhiteSpace(nombre) || nombre.Length < 5) return false;
        if (nombre.Contains("GAXIOLA GAXIOLA", StringComparison.OrdinalIgnoreCase)) return false;
        if (nombre.Contains("QUIEN CORRESPONDA", StringComparison.OrdinalIgnoreCase)) return false;
        if (nombre.Contains("NEUROCIRUJANO", StringComparison.OrdinalIgnoreCase)) return false;
        if (nombre.StartsWith("Masculino", StringComparison.OrdinalIgnoreCase) ||
            nombre.StartsWith("Femenino", StringComparison.OrdinalIgnoreCase)) return false;
        return nombre.Contains(' ');
    }

    private static string LimpiarNombreInforme(string raw)
    {
        var limpio = NormalizarEspacios(raw.Trim(' ', '.', ',', ':', ';', '-'));
        // Separar sufijo "de" pegado a un apellido en mayúsculas (ej. "SOTOde" -> "SOTO de", "ROSASde" -> "ROSAS de")
        limpio = Regex.Replace(limpio, @"([A-ZÁÉÍÓÚÜÑ]{2,})(de|del|quien|el|la)\b", "$1 $2");
        limpio = Regex.Replace(
            limpio,
            @"\b(masculino|femenino|quien|el\s+cual|la\s+cual|de\s*\d+\s*a[ñn]os|de\s+edad|con\s+fecha|con\s+NSS|con\s+Diagn[oó]stico|con\s+APP|tra[ií]do|siendo|sufri[oó]|present[oó]|tiene|cuenta|es\s+portador|es\s+paciente|desde\s+el|desde\s+la|desde\s+hace|en\s+varias|por\s+el|Edad).*$",
            "",
            RegexOptions.IgnoreCase).Trim(' ', ',', '.', ':', ';', '-');
        return NormalizarEspacios(limpio);
    }

    /// <summary>
    /// Repara automáticamente en la base de datos los registros llamados "Informe Médico #..."
    /// extrayendo el nombre real del paciente que viene inmerso dentro del texto del informe.
    /// </summary>
    public async Task<int> RepararNombresInformesGenericosAsync()
    {
        var genericos = await _db.Pacientes
            .Include(p => p.Consultas)
            .Where(p => p.NombreCompleto.StartsWith("Informe Médico #"))
            .ToListAsync();

        if (genericos.Count == 0) return 0;

        var todosPacientes = await _db.Pacientes
            .Where(p => !p.NombreCompleto.StartsWith("Informe Médico #"))
            .ToListAsync();

        var mapaPorNombre = new Dictionary<string, Paciente>(StringComparer.OrdinalIgnoreCase);
        foreach (var p in todosPacientes)
        {
            var clave = NormalizarEspacios(p.NombreCompleto);
            if (!mapaPorNombre.ContainsKey(clave))
                mapaPorNombre[clave] = p;
        }

        var reparados = 0;
        foreach (var gen in genericos)
        {
            var consulta = gen.Consultas.FirstOrDefault();
            var texto = consulta?.TextoCompleto ?? consulta?.NotasClinicas ?? "";
            var nombreReal = ExtraerNombrePacienteDeInforme(texto);
            if (!EsNombrePacienteValido(nombreReal) || nombreReal == null)
                continue;

            int? edadExtraida = null;
            var mEdad = RegexEdadInforme.Match(texto);
            if (mEdad.Success && int.TryParse(mEdad.Groups[1].Value, out var eVal) && eVal is > 0 and <= 120)
                edadExtraida = eVal;

            if (mapaPorNombre.TryGetValue(nombreReal, out var existente) && existente.Id != gen.Id)
            {
                // Reasignar las consultas al paciente existente y eliminar el registro genérico
                foreach (var c in gen.Consultas.ToList())
                {
                    c.PacienteId = existente.Id;
                }
                if (edadExtraida.HasValue && !existente.Edad.HasValue)
                    existente.Edad = edadExtraida;
                _db.Pacientes.Remove(gen);
            }
            else
            {
                gen.NombreCompleto = nombreReal;
                if (edadExtraida.HasValue && !gen.Edad.HasValue)
                    gen.Edad = edadExtraida;
                mapaPorNombre[nombreReal] = gen;
            }
            reparados++;
        }

        if (reparados > 0)
            await _db.SaveChangesAsync();

        return reparados;
    }

    private void ProcesarBloque(
        List<string> bloque,
        string fuente,
        MigrationResult result,
        Dictionary<string, Paciente> mapaPacientes)
    {
        if (bloque.Count == 0) return;

        var cabecera = bloque[0];
        var match = RegexCabecera.Match(cabecera);
        if (!match.Success) return;

        var nombreCompleto = NormalizarEspacios(match.Groups[1].Value);
        var edad = int.TryParse(match.Groups[2].Value, out var e) ? e : (int?)null;
        var fechaConsultaStr = match.Groups[3].Value;
        var fechaConsulta = ParseFecha(fechaConsultaStr);
        if (fechaConsulta == DateTime.MinValue)
        {
            result.Errores.Add($"Fecha inválida en registro de '{nombreCompleto}': {fechaConsultaStr}");
            return;
        }

        if (!mapaPacientes.TryGetValue(nombreCompleto, out var paciente))
        {
            paciente = new Paciente
            {
                NombreCompleto = nombreCompleto,
                Edad = edad,
                FuenteArchivo = fuente
            };
            _db.Pacientes.Add(paciente);
            mapaPacientes[nombreCompleto] = paciente;
            result.PacientesNuevos++;
        }
        else
        {
            if (edad.HasValue && (!paciente.Edad.HasValue || fechaConsulta >= DateTime.Today.AddYears(-2)))
                paciente.Edad = edad;
        }

        var lineasLimpias = bloque
            .Where(l => !string.IsNullOrWhiteSpace(l))
            .ToList();
        var textoBloque = string.Join("\n", lineasLimpias);

        // Si ya existe la misma consulta en la BD, registrar también esta copia en FuenteArchivo sin duplicar el historial
        var existente = paciente.Consultas.FirstOrDefault(c =>
            c.FechaConsulta.Date == fechaConsulta.Date &&
            string.Equals(c.TextoCompleto?.Trim(), textoBloque.Trim(), StringComparison.Ordinal));
        if (existente != null)
        {
            if (string.IsNullOrWhiteSpace(existente.FuenteArchivo))
                existente.FuenteArchivo = fuente;
            else if (!existente.FuenteArchivo.Contains(fuente, StringComparison.OrdinalIgnoreCase))
                existente.FuenteArchivo = $"{existente.FuenteArchivo} | {fuente}";
            return;
        }

        // Fecha de nacimiento o cumpleaños si aparece en el bloque
        var matchFechaNac = RegexFechaNac.Match(textoBloque);
        if (matchFechaNac.Success && paciente.FechaNacimiento == null)
        {
            var fnParsed = ParseFecha(matchFechaNac.Groups[1].Value);
            if (fnParsed != DateTime.MinValue)
                paciente.FechaNacimiento = fnParsed;
        }

        // Teléfono si aparece en el bloque
        if (string.IsNullOrWhiteSpace(paciente.Telefono))
        {
            var matchTel = RegexTelefono.Match(textoBloque);
            if (matchTel.Success)
            {
                var candidatoTel = matchTel.Groups[1].Value.Trim();
                if (!RegexFechaSimple.IsMatch(candidatoTel) && !candidatoTel.Contains("6244355"))
                    paciente.Telefono = candidatoTel;
            }
        }

        // Extraer TA y Peso (segunda línea generalmente)
        string? ta = null, peso = null;
        var tieneLineaSignos = false;
        if (lineasLimpias.Count > 1)
        {
            var matchTA = RegexTA.Match(lineasLimpias[1]);
            var matchPeso = RegexPeso.Match(lineasLimpias[1]);
            if (matchTA.Success) { ta = matchTA.Groups[1].Value; tieneLineaSignos = true; }
            if (matchPeso.Success) { peso = matchPeso.Groups[1].Value + " kg"; tieneLineaSignos = true; }
        }

        // Índice donde inician las notas clínicas o solicitud de estudios
        var notasClinIndex = lineasLimpias.FindIndex(l =>
            l.TrimStart().StartsWith("Cita", StringComparison.OrdinalIgnoreCase) ||
            l.TrimStart().StartsWith("Favor de realizar", StringComparison.OrdinalIgnoreCase));

        // Extraer tratamiento / medicamentos
        var inicioTratamiento = tieneLineaSignos ? 2 : 1;
        var finTratamiento = notasClinIndex >= 0 ? notasClinIndex : lineasLimpias.Count;
        var lineasTratamiento = new List<string>();
        for (int i = inicioTratamiento; i < finTratamiento; i++)
        {
            var linea = lineasLimpias[i].Trim();
            if (string.IsNullOrWhiteSpace(linea)) continue;
            if (RegexFechaNac.IsMatch(linea) && !Regex.IsMatch(linea, @"^\d+\.-")) continue;
            lineasTratamiento.Add(linea);
        }
        var medicamentosStr = lineasTratamiento.Count > 0
            ? string.Join("\n", lineasTratamiento)
            : null;

        // Detectar tipo de registro
        var tipoRegistro = "Consulta";
        if (textoBloque.Contains("Favor de realizar:", StringComparison.OrdinalIgnoreCase))
            tipoRegistro = "Estudio";
        else if (textoBloque.Contains("Fecha de nacimiento:", StringComparison.OrdinalIgnoreCase) &&
                 !textoBloque.Contains("Cita", StringComparison.OrdinalIgnoreCase))
            tipoRegistro = "Receta";

        // Extraer diagnóstico
        string? diagnostico = null;
        var matchDx = RegexDiagnostico.Match(textoBloque);
        if (matchDx.Success)
            diagnostico = matchDx.Groups[1].Value.Trim().Replace("\n", " ");

        // Notas clínicas
        var notasClinicas = notasClinIndex >= 0
            ? string.Join("\n", lineasLimpias.Skip(notasClinIndex).Select(l => l.Trim()))
            : null;

        var consulta = new Consulta
        {
            Paciente = paciente,
            FechaConsulta = fechaConsulta,
            TensionArterial = ta,
            Peso = peso,
            Medicamentos = medicamentosStr,
            NotasClinicas = notasClinicas,
            Diagnostico = diagnostico,
            TextoCompleto = textoBloque,
            TipoRegistro = tipoRegistro,
            FuenteArchivo = fuente
        };

        paciente.Consultas.Add(consulta);
        _db.Consultas.Add(consulta);
        result.ConsultasImportadas++;
    }

    private static string NormalizarEspacios(string texto) =>
        Regex.Replace(texto.Trim(), @"\s+", " ");

    private static DateTime ParseFecha(string fechaStr)
    {
        var limpia = fechaStr.Trim().Replace('/', '-');
        string[] formatos = ["dd-MM-yyyy", "d-M-yyyy", "dd-M-yyyy", "d-MM-yyyy", "dd-MM-yy", "d-M-yy"];
        if (DateTime.TryParseExact(limpia, formatos,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None, out var fecha))
            return fecha;

        return DateTime.MinValue;
    }
}

public class MigrationResult
{
    public string Archivo { get; set; } = string.Empty;
    public int TotalBloques { get; set; }
    public int PacientesNuevos { get; set; }
    public int ConsultasImportadas { get; set; }
    public List<string> Errores { get; set; } = new();
}
