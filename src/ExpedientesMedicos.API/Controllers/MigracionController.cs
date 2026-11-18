using ExpedientesMedicos.Infrastructure.Data;
using ExpedientesMedicos.Infrastructure.Services;
using Microsoft.AspNetCore.Mvc;

namespace ExpedientesMedicos.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MigracionController : ControllerBase
{
    private readonly DocxMigrationService _migrationService;
    private readonly AppDbContext _db;

    public MigracionController(DocxMigrationService migrationService, AppDbContext db)
    {
        _migrationService = migrationService;
        _db = db;
    }

    // POST api/migracion/importar
    // Body: { "rutaArchivo": "C:\\ruta\\al\\archivo.docx" }
    [HttpPost("importar")]
    public async Task<IActionResult> Importar([FromBody] ImportarRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.RutaArchivo))
            return BadRequest("Debe especificar la ruta del archivo.");

        if (!System.IO.File.Exists(request.RutaArchivo))
            return NotFound($"No se encontró el archivo: {request.RutaArchivo}");

        var extension = Path.GetExtension(request.RutaArchivo).ToLowerInvariant();
        if (extension is not ".docx" and not ".doc" and not ".odt")
            return BadRequest("Solo se admiten archivos .doc, .docx y .odt (OpenOffice).");
        try { return Ok(await _migrationService.MigrarArchivoConConversionAsync(request.RutaArchivo, request.NombreOriginal)); }
        catch (InvalidOperationException ex) { return Problem(ex.Message, statusCode: 422); }
    }

    [HttpPost("subir")]
    [RequestSizeLimit(150_000_000)]
    [RequestFormLimits(MultipartBodyLengthLimit = 150_000_000)]
    public async Task<IActionResult> Subir([FromForm] IFormFile archivo)
    {
        if (archivo == null || archivo.Length == 0) return BadRequest("Selecciona un archivo.");
        var extension = Path.GetExtension(Path.GetFileName(archivo.FileName)).ToLowerInvariant();
        if (extension is not ".docx" and not ".doc" and not ".odt")
            return BadRequest("Selecciona un archivo .doc, .docx o .odt (OpenOffice).");
        if (archivo.Length > 150_000_000) return BadRequest("El archivo supera el límite de 150 MB.");
        var temporal = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N") + extension);
        try
        {
            await using (var stream = System.IO.File.Create(temporal)) await archivo.CopyToAsync(stream);
            var nombreOriginal = Path.GetFileName(archivo.FileName);
            var result = await _migrationService.MigrarArchivoConConversionAsync(temporal, nombreOriginal);
            result.Archivo = nombreOriginal;
            return Ok(result);
        }
        catch (InvalidOperationException ex) { return Problem(ex.Message, statusCode: 422); }
        finally { if (System.IO.File.Exists(temporal)) System.IO.File.Delete(temporal); }
    }
}

public record ImportarRequest(string RutaArchivo, string? NombreOriginal = null);
