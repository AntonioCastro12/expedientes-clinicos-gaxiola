namespace ExpedientesMedicos.Core.Models;

public class Paciente
{
    public int Id { get; set; }
    public string NombreCompleto { get; set; } = string.Empty;
    public int? Edad { get; set; }
    public DateTime? FechaNacimiento { get; set; }
    public string? Telefono { get; set; }
    public string? FuenteArchivo { get; set; }

    public ICollection<Consulta> Consultas { get; set; } = new List<Consulta>();
}
