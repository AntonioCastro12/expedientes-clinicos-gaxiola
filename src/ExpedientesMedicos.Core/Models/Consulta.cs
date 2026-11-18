using System.Text.Json.Serialization;

namespace ExpedientesMedicos.Core.Models;

public class Consulta
{
    public int Id { get; set; }
    public int PacienteId { get; set; }
    public DateTime FechaConsulta { get; set; }
    public string? TensionArterial { get; set; }
    public string? Peso { get; set; }
    public string? Medicamentos { get; set; }
    public string? NotasClinicas { get; set; }   // APP, PA, EF, IDx, PLAN
    public string? Diagnostico { get; set; }
    public string? TextoCompleto { get; set; }   // Texto raw del bloque completo
    public string? TipoRegistro { get; set; }    // "Consulta", "Receta", "Estudio", "Informe Médico"
    public string? FuenteArchivo { get; set; }   // Archivo de origen (3.5, 4.0, 4.5, 5.0, informes médicos 2)

    [JsonIgnore]
    public Paciente? Paciente { get; set; }
}
