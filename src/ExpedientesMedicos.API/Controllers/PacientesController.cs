using ExpedientesMedicos.Core.Models;
using ExpedientesMedicos.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpedientesMedicos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PacientesController : ControllerBase
{
    private readonly AppDbContext _db;

    public PacientesController(AppDbContext db)
    {
        _db = db;
    }

    // GET api/pacientes/buscar?q=Sandra&fuente=4.0&page=1&pageSize=20
    [HttpGet("buscar")]
    public async Task<IActionResult> Buscar(
        [FromQuery] string q = "",
        [FromQuery] string fuente = "",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var term = q?.Trim() ?? "";
        var fuenteTerm = fuente?.Trim() ?? "";

        var query = _db.Pacientes.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(fuenteTerm))
        {
            query = query.Where(p =>
                (p.FuenteArchivo != null && EF.Functions.Like(p.FuenteArchivo, $"%{fuenteTerm}%")) ||
                p.Consultas.Any(c => c.FuenteArchivo != null && EF.Functions.Like(c.FuenteArchivo, $"%{fuenteTerm}%")));
        }

        if (!string.IsNullOrWhiteSpace(term))
        {
            var termNorm = NormalizarTextoBusqueda(term);
            var likeNorm = $"%{termNorm}%";
            var digitsOnly = new string(term.Where(char.IsDigit).ToArray());

            query = query.Where(p =>
                EF.Functions.Like(
                    p.NombreCompleto
                        .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                        .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                    likeNorm) ||
                (p.Telefono != null && EF.Functions.Like(p.Telefono, $"%{term}%")) ||
                (digitsOnly.Length >= 3 && p.Telefono != null &&
                 EF.Functions.Like(
                     p.Telefono.Replace(" ", "").Replace("-", "").Replace("(", "").Replace(")", ""),
                     $"%{digitsOnly}%")) ||
                p.Consultas.Any(c =>
                    (c.TextoCompleto != null && EF.Functions.Like(
                        c.TextoCompleto
                            .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                            .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                        likeNorm)) ||
                    (c.NotasClinicas != null && EF.Functions.Like(
                        c.NotasClinicas
                            .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                            .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                        likeNorm)) ||
                    (c.Diagnostico != null && EF.Functions.Like(
                        c.Diagnostico
                            .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                            .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                        likeNorm)) ||
                    (c.Medicamentos != null && EF.Functions.Like(
                        c.Medicamentos
                            .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                            .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                        likeNorm))));

            query = query
                .OrderByDescending(p => EF.Functions.Like(
                    p.NombreCompleto
                        .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
                        .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n"),
                    likeNorm))
                .ThenBy(p => p.NombreCompleto);
        }
        else
        {
            query = query.OrderBy(p => p.NombreCompleto);
        }

        var total = await query.CountAsync();
        var pacientes = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new
            {
                p.Id,
                p.NombreCompleto,
                p.Edad,
                p.FechaNacimiento,
                p.Telefono,
                p.FuenteArchivo,
                TotalConsultas = string.IsNullOrWhiteSpace(fuenteTerm)
                    ? p.Consultas.Count()
                    : p.Consultas.Count(c =>
                        (c.FuenteArchivo != null && EF.Functions.Like(c.FuenteArchivo, $"%{fuenteTerm}%")) ||
                        (c.FuenteArchivo == null && p.FuenteArchivo != null && EF.Functions.Like(p.FuenteArchivo, $"%{fuenteTerm}%"))),
                UltimaConsulta = p.Consultas
                    .OrderByDescending(c => c.FechaConsulta)
                    .Select(c => (DateTime?)c.FechaConsulta)
                    .FirstOrDefault()
            })
            .ToListAsync();

        return Ok(new { total, page, pageSize, pacientes });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarPacienteRequest request)
    {
        var paciente = await _db.Pacientes.FindAsync(id);
        if (paciente == null) return NotFound();
        var nombre = request.NombreCompleto?.Trim();
        if (string.IsNullOrWhiteSpace(nombre)) return BadRequest("El nombre es obligatorio.");
        paciente.NombreCompleto = nombre;
        paciente.Edad = request.Edad is >= 0 and <= 130 ? request.Edad : null;
        paciente.FechaNacimiento = request.FechaNacimiento;
        paciente.Telefono = request.Telefono?.Trim();
        if (!string.IsNullOrWhiteSpace(request.FuenteArchivo))
            paciente.FuenteArchivo = request.FuenteArchivo.Trim();
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // GET api/pacientes/5
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var paciente = await _db.Pacientes
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id);

        if (paciente == null) return NotFound();

        var consultas = await _db.Consultas
            .AsNoTracking()
            .Where(c => c.PacienteId == id)
            .OrderByDescending(c => c.FechaConsulta)
            .ThenByDescending(c => c.Id)
            .Select(c => new
            {
                c.Id,
                c.PacienteId,
                c.FechaConsulta,
                c.TensionArterial,
                c.Peso,
                c.Medicamentos,
                c.NotasClinicas,
                c.Diagnostico,
                c.TextoCompleto,
                c.TipoRegistro,
                FuenteArchivo = c.FuenteArchivo ?? paciente.FuenteArchivo
            })
            .ToListAsync();

        return Ok(new
        {
            paciente.Id,
            paciente.NombreCompleto,
            paciente.Edad,
            paciente.FechaNacimiento,
            paciente.Telefono,
            paciente.FuenteArchivo,
            Consultas = consultas
        });
    }

    // GET api/pacientes/stats
    [HttpGet("stats")]
    public async Task<IActionResult> Stats()
    {
        var filas = await _db.Consultas
            .AsNoTracking()
            .Where(c => c.FuenteArchivo != null && c.FuenteArchivo != "")
            .Select(c => new { c.PacienteId, c.FuenteArchivo })
            .ToListAsync();

        var conteos = new Dictionary<string, (int consultas, HashSet<int> pacientes)>(StringComparer.OrdinalIgnoreCase);

        // Garantizar que los 5 apartados base siempre estén presentes aunque tengan 0 registros
        foreach (var baseKey in new[] { "3.5", "4.0", "4.5", "5.0", "informes" })
            conteos[baseKey] = (0, new HashSet<int>());

        foreach (var f in filas)
        {
            var partes = f.FuenteArchivo!.Split('|', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            var clavesVistasEnFila = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var parte in partes)
            {
                var clave = ExtraerClaveCopia(parte);
                if (string.IsNullOrWhiteSpace(clave) || !clavesVistasEnFila.Add(clave))
                    continue;

                if (!conteos.TryGetValue(clave, out var acc))
                {
                    acc = (0, new HashSet<int>());
                }
                acc.consultas++;
                acc.pacientes.Add(f.PacienteId);
                conteos[clave] = acc;
            }
        }

        // Ordenar: primero las copias numéricas (3.5, 4.0, 4.5, 5.0, 5.9, 6.0...), luego 'informes', luego otros archivos
        var ordenadas = conteos
            .OrderBy(kv =>
            {
                if (double.TryParse(kv.Key, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out _)) return 0;
                if (kv.Key.Equals("informes", StringComparison.OrdinalIgnoreCase)) return 1;
                return 2;
            })
            .ThenBy(kv =>
                double.TryParse(kv.Key, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var num)
                    ? num
                    : double.MaxValue)
            .ThenBy(kv => kv.Key, StringComparer.OrdinalIgnoreCase)
            .Select(kv => new
            {
                Archivo = kv.Key,
                TotalConsultas = kv.Value.consultas,
                TotalPacientes = kv.Value.pacientes.Count
            })
            .ToList();

        return Ok(new
        {
            TotalPacientes = await _db.Pacientes.CountAsync(),
            TotalConsultas = await _db.Consultas.CountAsync(),
            UltimaConsulta = await _db.Consultas
                .OrderByDescending(c => c.FechaConsulta)
                .Select(c => c.FechaConsulta)
                .FirstOrDefaultAsync(),
            PorArchivo = ordenadas
        });
    }

    private static string NormalizarTextoBusqueda(string texto) =>
        texto.Trim()
            .Replace("Á", "a").Replace("É", "e").Replace("Í", "i").Replace("Ó", "o").Replace("Ú", "u").Replace("Ü", "u").Replace("Ñ", "n")
            .Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u").Replace("ü", "u").Replace("ñ", "n")
            .ToLowerInvariant();

    private static string ExtraerClaveCopia(string nombreArchivo)
    {
        var limpio = nombreArchivo.Trim();
        var mCopia = System.Text.RegularExpressions.Regex.Match(limpio, @"copia\s+(\d+(?:\.\d+)?)", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (mCopia.Success)
            return mCopia.Groups[1].Value;

        if (limpio.Contains("informes", StringComparison.OrdinalIgnoreCase))
            return "informes";

        return System.Text.RegularExpressions.Regex.Replace(limpio, @"\.(docx|doc|odt)$", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase).Trim();
    }

    // GET api/pacientes/recientes?limit=12
    [HttpGet("recientes")]
    public async Task<IActionResult> Recientes([FromQuery] int limit = 12)
    {
        limit = Math.Clamp(limit, 1, 50);
        var pacientes = await _db.Pacientes
            .AsNoTracking()
            .Select(p => new
            {
                p.Id,
                p.NombreCompleto,
                p.Edad,
                p.FechaNacimiento,
                p.Telefono,
                p.FuenteArchivo,
                TotalConsultas = p.Consultas.Count(),
                UltimaConsulta = p.Consultas
                    .OrderByDescending(c => c.FechaConsulta)
                    .Select(c => (DateTime?)c.FechaConsulta)
                    .FirstOrDefault()
            })
            .OrderByDescending(p => p.UltimaConsulta)
            .ThenBy(p => p.NombreCompleto)
            .Take(limit)
            .ToListAsync();

        return Ok(pacientes);
    }
}

public record ActualizarPacienteRequest(string? NombreCompleto, int? Edad, DateTime? FechaNacimiento, string? Telefono, string? FuenteArchivo = null);
