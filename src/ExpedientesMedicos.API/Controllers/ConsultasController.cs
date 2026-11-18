using ExpedientesMedicos.Core.Models;
using ExpedientesMedicos.Infrastructure.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ExpedientesMedicos.API.Controllers;

[ApiController]
[Route("api/consultas")]
public class ConsultasController(AppDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Crear([FromBody] CrearConsultaRequest request)
    {
        var nombre = request.NombrePaciente?.Trim();
        if (string.IsNullOrWhiteSpace(nombre) && request.PacienteId is null or <= 0)
            return BadRequest("Debe indicar el nombre del paciente.");

        Paciente? paciente = null;
        if (request.PacienteId is > 0)
        {
            paciente = await db.Pacientes.FindAsync(request.PacienteId.Value);
        }

        if (paciente == null && !string.IsNullOrWhiteSpace(nombre))
        {
            var nombreNorm = System.Text.RegularExpressions.Regex.Replace(nombre, @"\s+", " ").Trim();
            paciente = await db.Pacientes
                .FirstOrDefaultAsync(p => p.NombreCompleto.ToLower() == nombreNorm.ToLower());
            if (paciente == null)
            {
                paciente = new Paciente
                {
                    NombreCompleto = nombreNorm,
                    Edad = request.Edad,
                    Telefono = request.Telefono?.Trim(),
                    FuenteArchivo = string.IsNullOrWhiteSpace(request.FuenteArchivo)
                        ? "formato carta copia 5.0.docx"
                        : request.FuenteArchivo.Trim()
                };
                db.Pacientes.Add(paciente);
                await db.SaveChangesAsync();
            }
        }

        if (paciente == null) return BadRequest("No se pudo identificar al paciente.");

        if (request.Edad.HasValue) paciente.Edad = request.Edad;
        if (!string.IsNullOrWhiteSpace(request.Telefono)) paciente.Telefono = request.Telefono.Trim();

        var fecha = request.FechaConsulta == default ? DateTime.Today : request.FechaConsulta;
        var consulta = new Consulta
        {
            PacienteId = paciente.Id,
            FechaConsulta = fecha,
            TensionArterial = request.TensionArterial?.Trim(),
            Peso = request.Peso?.Trim(),
            Medicamentos = request.Medicamentos?.Trim(),
            NotasClinicas = request.NotasClinicas?.Trim(),
            Diagnostico = request.Diagnostico?.Trim(),
            TextoCompleto = request.TextoCompleto?.Trim(),
            TipoRegistro = string.IsNullOrWhiteSpace(request.TipoRegistro) ? "Consulta" : request.TipoRegistro.Trim(),
            FuenteArchivo = string.IsNullOrWhiteSpace(request.FuenteArchivo)
                ? (paciente.FuenteArchivo ?? "formato carta copia 5.0.docx")
                : request.FuenteArchivo.Trim()
        };

        db.Consultas.Add(consulta);
        await db.SaveChangesAsync();

        return Ok(new { consulta.Id, PacienteId = paciente.Id, paciente.NombreCompleto });
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Actualizar(int id, [FromBody] ActualizarConsultaRequest request)
    {
        var consulta = await db.Consultas.FindAsync(id);
        if (consulta == null) return NotFound();
        if (request.FechaConsulta == default) return BadRequest("La fecha es obligatoria.");
        consulta.FechaConsulta = request.FechaConsulta;
        consulta.TensionArterial = request.TensionArterial?.Trim();
        consulta.Peso = request.Peso?.Trim();
        consulta.Medicamentos = request.Medicamentos?.Trim();
        consulta.NotasClinicas = request.NotasClinicas?.Trim();
        consulta.Diagnostico = request.Diagnostico?.Trim();
        consulta.TipoRegistro = request.TipoRegistro?.Trim();
        if (!string.IsNullOrWhiteSpace(request.TextoCompleto))
            consulta.TextoCompleto = request.TextoCompleto.Trim();
        if (!string.IsNullOrWhiteSpace(request.FuenteArchivo))
            consulta.FuenteArchivo = request.FuenteArchivo.Trim();
        await db.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id)
    {
        var consulta = await db.Consultas.FindAsync(id);
        if (consulta == null) return NotFound();
        db.Consultas.Remove(consulta);
        await db.SaveChangesAsync();
        return NoContent();
    }
}

public record CrearConsultaRequest(
    int? PacienteId,
    string? NombrePaciente,
    int? Edad,
    string? Telefono,
    DateTime FechaConsulta,
    string? TensionArterial,
    string? Peso,
    string? Medicamentos,
    string? NotasClinicas,
    string? Diagnostico,
    string? TextoCompleto,
    string? TipoRegistro,
    string? FuenteArchivo);

public record ActualizarConsultaRequest(
    DateTime FechaConsulta,
    string? TensionArterial,
    string? Peso,
    string? Medicamentos,
    string? NotasClinicas,
    string? Diagnostico,
    string? TipoRegistro,
    string? TextoCompleto = null,
    string? FuenteArchivo = null);
