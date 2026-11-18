using ExpedientesMedicos.Core.Models;
using Microsoft.EntityFrameworkCore;

namespace ExpedientesMedicos.Infrastructure.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Paciente> Pacientes => Set<Paciente>();
    public DbSet<Consulta> Consultas => Set<Consulta>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Paciente>(e =>
        {
            e.HasKey(p => p.Id);
            e.Property(p => p.NombreCompleto).IsRequired().HasMaxLength(200);
            e.HasIndex(p => p.NombreCompleto);
            e.HasIndex(p => p.Telefono);
            e.HasMany(p => p.Consultas)
             .WithOne(c => c.Paciente)
             .HasForeignKey(c => c.PacienteId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Consulta>(e =>
        {
            e.HasKey(c => c.Id);
            e.HasIndex(c => c.FechaConsulta);
            e.HasIndex(c => c.PacienteId);
            e.HasIndex(c => c.FuenteArchivo);
            e.HasIndex(c => new { c.PacienteId, c.FechaConsulta });
        });
    }
}
