using ExpedientesMedicos.Infrastructure.Data;
using ExpedientesMedicos.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

var envPort = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(envPort))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{envPort}");
}

// ─── Servicios ───────────────────────────────────────────────────────────────
builder.Services.AddControllers()
    .AddJsonOptions(opt =>
    {
        opt.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
    });
builder.Services.AddOpenApi();

// Resolver ruta única y fija de la base de datos SQLite en src/ExpedientesMedicos.API/expedientes_medicos.db
var contentRoot = builder.Environment.ContentRootPath;
var candidateProjectDir = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", ".."));
var dataDir = File.Exists(Path.Combine(contentRoot, "ExpedientesMedicos.API.csproj"))
    ? contentRoot
    : (File.Exists(Path.Combine(candidateProjectDir, "ExpedientesMedicos.API.csproj"))
        ? candidateProjectDir
        : contentRoot);

var dbPath = Path.Combine(dataDir, "expedientes_medicos.db");
builder.Services.AddDbContext<AppDbContext>(opt =>
    opt.UseSqlite($"Data Source={dbPath};Cache=Shared"));

// Límite de subida para expedientes grandes (.doc/.docx/.odt de hasta 150 MB)
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 150_000_000;
});
builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 150_000_000;
});

// Servicios de negocio
builder.Services.AddScoped<DocxMigrationService>();

// CORS abierto para uso local (localhost:4200, 127.0.0.1:4200, etc.)
builder.Services.AddCors(opt =>
    opt.AddPolicy("Angular", p => p
        .AllowAnyOrigin()
        .AllowAnyMethod()
        .AllowAnyHeader()));

var app = builder.Build();

// ─── Migración automática e índices de BD al iniciar ─────────────────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.EnsureCreated();
    db.Database.ExecuteSqlRaw("PRAGMA journal_mode=WAL;");
    db.Database.ExecuteSqlRaw("PRAGMA synchronous=NORMAL;");

    // Verificar si la columna FuenteArchivo ya existe antes de intentar ALTER TABLE
    var conn = db.Database.GetDbConnection();
    await conn.OpenAsync();
    var tieneColumnaFuente = false;
    await using (var cmd = conn.CreateCommand())
    {
        cmd.CommandText = "PRAGMA table_info(Consultas);";
        await using var reader = await cmd.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            if (string.Equals(reader.GetString(1), "FuenteArchivo", StringComparison.OrdinalIgnoreCase))
            {
                tieneColumnaFuente = true;
                break;
            }
        }
    }
    if (!tieneColumnaFuente)
    {
        db.Database.ExecuteSqlRaw("ALTER TABLE Consultas ADD COLUMN FuenteArchivo TEXT;");
    }

    db.Database.ExecuteSqlRaw("CREATE INDEX IF NOT EXISTS IX_Pacientes_NombreCompleto ON Pacientes (NombreCompleto);");
    db.Database.ExecuteSqlRaw("CREATE INDEX IF NOT EXISTS IX_Pacientes_Telefono ON Pacientes (Telefono);");
    db.Database.ExecuteSqlRaw("CREATE INDEX IF NOT EXISTS IX_Pacientes_FuenteArchivo ON Pacientes (FuenteArchivo);");
    db.Database.ExecuteSqlRaw("CREATE INDEX IF NOT EXISTS IX_Consultas_FuenteArchivo ON Consultas (FuenteArchivo);");
    db.Database.ExecuteSqlRaw("CREATE INDEX IF NOT EXISTS IX_Consultas_PacienteId_FechaConsulta ON Consultas (PacienteId, FechaConsulta DESC);");

    // Reparar automáticamente cualquier informe cuyo nombre de paciente venga inmerso dentro del texto
    var migrationSvc = scope.ServiceProvider.GetRequiredService<DocxMigrationService>();
    await migrationSvc.RepararNombresInformesGenericosAsync();
    db.Database.ExecuteSqlRaw(@"
        CREATE VIEW IF NOT EXISTS Vista_Consultas_Con_Paciente AS
        SELECT 
            c.Id AS ConsultaId,
            p.Id AS PacienteId,
            p.NombreCompleto AS NombrePaciente,
            p.Edad,
            p.Telefono,
            c.FechaConsulta,
            c.TipoRegistro,
            COALESCE(c.FuenteArchivo, p.FuenteArchivo) AS CopiaArchivo,
            c.TensionArterial,
            c.Peso,
            c.Diagnostico,
            c.Medicamentos,
            c.NotasClinicas,
            c.TextoCompleto
        FROM Consultas c
        INNER JOIN Pacientes p ON p.Id = c.PacienteId;
    ");
}

// ─── Middleware ───────────────────────────────────────────────────────────────
app.UseCors("Angular");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseStaticFiles();
app.UseAuthorization();
app.MapControllers();

// SPA fallback: sirve Angular en producción si existe wwwroot/index.html
app.MapFallbackToFile("index.html");

app.Run();
