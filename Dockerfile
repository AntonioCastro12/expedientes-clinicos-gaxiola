FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

COPY ExpedientesMedicos.slnx ./
COPY src/ExpedientesMedicos.Core/ExpedientesMedicos.Core.csproj src/ExpedientesMedicos.Core/
COPY src/ExpedientesMedicos.Infrastructure/ExpedientesMedicos.Infrastructure.csproj src/ExpedientesMedicos.Infrastructure/
COPY src/ExpedientesMedicos.API/ExpedientesMedicos.API.csproj src/ExpedientesMedicos.API/

RUN dotnet restore src/ExpedientesMedicos.API/ExpedientesMedicos.API.csproj

COPY src/ src/
RUN dotnet publish src/ExpedientesMedicos.API/ExpedientesMedicos.API.csproj -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /out ./
COPY src/ExpedientesMedicos.API/wwwroot ./wwwroot
COPY src/ExpedientesMedicos.API/expedientes_medicos.db ./expedientes_medicos.db

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "ExpedientesMedicos.API.dll"]
