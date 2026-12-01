using FleetApi.Models;
using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace FleetApi.Data;

public class AppDbContext : IdentityDbContext<User, IdentityRole<Guid>, Guid>, IDataProtectionKeyContext
{
    private const string TipoInstante = "timestamp with time zone";

    // Instantes são "timestamp with time zone" (UTC). O Npgsql grava DateTime só com Kind=Utc e
    // devolve Kind=Utc na leitura, então a API serializa com "Z" (ADR-0009).
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Delivery> Deliveries => Set<Delivery>();
    public DbSet<TelemetryRecord> TelemetryRecords => Set<TelemetryRecord>();

    public DbSet<VehicleCategory> VehicleCategories => Set<VehicleCategory>();
    public DbSet<CatalogItem> CatalogItems => Set<CatalogItem>();
    public DbSet<Pricing> Pricing => Set<Pricing>();
    public DbSet<Driver> Drivers => Set<Driver>();
    public DbSet<DriverVehicle> DriverVehicles => Set<DriverVehicle>();
    public DbSet<DriverDocument> DriverDocuments => Set<DriverDocument>();
    public DbSet<CustomerProfile> CustomerProfiles => Set<CustomerProfile>();
    public DbSet<PhoneVerification> PhoneVerifications => Set<PhoneVerification>();
    public DbSet<Quote> Quotes => Set<Quote>();
    public DbSet<Freight> Freights => Set<Freight>();
    public DbSet<FreightPhoto> FreightPhotos => Set<FreightPhoto>();
    public DbSet<Payment> Payments => Set<Payment>();

    /// <summary>Chaves que cifram o cookie de sessão; no banco, sobrevivem a um reinício (ADR-0004).</summary>
    public DbSet<DataProtectionKey> DataProtectionKeys => Set<DataProtectionKey>();

    // Os valores padrão abaixo existem só no esquema (baseline = antigo db/init.sql). Com
    // ValueGeneratedNever o EF sempre envia o valor da entidade: sem isso, um 0 gravado de
    // propósito seria trocado pelo padrão do banco.
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasPostgresExtension("pgcrypto");

        modelBuilder.Entity<Vehicle>(e =>
        {
            e.ToTable("vehicles", t =>
            {
                // Latitude e longitude andam juntas, e quem tem posição tem sinal (ADR-0017).
                t.HasCheckConstraint("ck_vehicles_posicao_completa", "(latitude IS NULL) = (longitude IS NULL)");
                t.HasCheckConstraint("ck_vehicles_posicao_com_sinal", "latitude IS NULL OR last_signal_at IS NOT NULL");
            });
            e.HasKey(v => v.Id);
            e.Property(v => v.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(v => v.Plate).HasColumnName("plate").HasMaxLength(10);
            e.Property(v => v.Model).HasColumnName("model").HasMaxLength(100);
            e.Property(v => v.DriverName).HasColumnName("driver_name").HasMaxLength(150);
            e.Property(v => v.Status).HasColumnName("status").HasMaxLength(20)
                .HasDefaultValueSql("'parado'").ValueGeneratedNever();
            // Posição, velocidade e combustível são anuláveis e sem valor padrão (ADR-0017): nulo é
            // "sem dado", e um padrão inventaria um veículo em São Paulo a 0 km/h com tanque cheio.
            e.Property(v => v.Latitude).HasColumnName("latitude");
            e.Property(v => v.Longitude).HasColumnName("longitude");
            e.Property(v => v.Speed).HasColumnName("speed");
            e.Property(v => v.FuelLevel).HasColumnName("fuel_level");
            e.Property(v => v.UpdatedAt).HasColumnName("updated_at").HasColumnType(TipoInstante)
                .HasDefaultValueSql("NOW()").ValueGeneratedNever();
            e.Property(v => v.LastSignalAt).HasColumnName("last_signal_at").HasColumnType(TipoInstante);
            e.HasIndex(v => new { v.Plate, v.Id });
        });

        modelBuilder.Entity<Delivery>(e =>
        {
            e.ToTable("deliveries");
            e.HasKey(d => d.Id);
            e.Property(d => d.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(d => d.VehicleId).HasColumnName("vehicle_id");
            e.Property(d => d.Origin).HasColumnName("origin").HasMaxLength(200);
            e.Property(d => d.Destination).HasColumnName("destination").HasMaxLength(200);
            e.Property(d => d.Status).HasColumnName("status").HasMaxLength(20)
                .HasDefaultValueSql("'pendente'").ValueGeneratedNever();
            e.Property(d => d.CreatedAt).HasColumnName("created_at").HasColumnType(TipoInstante)
                .HasDefaultValueSql("NOW()").ValueGeneratedNever();
            e.Property(d => d.DeliveredAt).HasColumnName("delivered_at").HasColumnType(TipoInstante);
            e.Property(d => d.RoutePath).HasColumnName("route_path").HasColumnType("jsonb");
            e.HasOne(d => d.Vehicle).WithMany(v => v.Deliveries).HasForeignKey(d => d.VehicleId)
                .OnDelete(DeleteBehavior.NoAction);
            // Listagem paginada por cursor (created_at DESC, id DESC), com e sem filtro de status.
            // O índice por vehicle_id vem da chave estrangeira.
            e.HasIndex(d => new { d.CreatedAt, d.Id }).IsDescending(true, true);
            e.HasIndex(d => new { d.Status, d.CreatedAt }).IsDescending(false, true);
        });

        modelBuilder.Entity<TelemetryRecord>(e =>
        {
            e.ToTable("telemetry_records");
            e.HasKey(t => t.Id);
            e.Property(t => t.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(t => t.VehicleId).HasColumnName("vehicle_id");
            e.Property(t => t.Latitude).HasColumnName("latitude");
            e.Property(t => t.Longitude).HasColumnName("longitude");
            e.Property(t => t.Speed).HasColumnName("speed");
            e.Property(t => t.FuelLevel).HasColumnName("fuel_level");
            e.Property(t => t.RecordedAt).HasColumnName("recorded_at").HasColumnType(TipoInstante)
                .HasDefaultValueSql("NOW()").ValueGeneratedNever();
            e.HasOne(t => t.Vehicle).WithMany(v => v.TelemetryRecords).HasForeignKey(t => t.VehicleId)
                .OnDelete(DeleteBehavior.NoAction);
            // Garantia de banco contra instante repetido do mesmo veículo (H-27) e índice da
            // consulta "últimos registros do veículo". Cobre o prefixo vehicle_id da chave estrangeira.
            e.HasIndex(t => new { t.VehicleId, t.RecordedAt }).IsUnique().IsDescending(false, true);
        });

        ConfigurarIdentidade(modelBuilder);
        ConfigurarMarketplace(modelBuilder);
    }

    /// <summary>
    /// Tabelas do Identity e das chaves de proteção em snake_case e em inglês, como o resto do esquema
    /// (CONTRIBUTING §5.1). Só muda nomes: o comportamento é o do Identity.
    /// </summary>
    private static void ConfigurarIdentidade(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.ToTable("users");
            e.Property(u => u.Name).HasMaxLength(150);
            e.Property(u => u.CreatedAt).HasColumnType(TipoInstante).HasDefaultValueSql("NOW()").ValueGeneratedNever();
        });
        modelBuilder.Entity<IdentityRole<Guid>>().ToTable("roles");
        modelBuilder.Entity<IdentityUserRole<Guid>>().ToTable("user_roles");
        modelBuilder.Entity<IdentityUserClaim<Guid>>().ToTable("user_claims");
        modelBuilder.Entity<IdentityUserLogin<Guid>>().ToTable("user_logins");
        modelBuilder.Entity<IdentityUserToken<Guid>>().ToTable("user_tokens");
        modelBuilder.Entity<IdentityRoleClaim<Guid>>().ToTable("role_claims");
        modelBuilder.Entity<DataProtectionKey>().ToTable("data_protection_keys");

        foreach (var tipo in new[]
                 {
                     typeof(User), typeof(IdentityRole<Guid>), typeof(IdentityUserRole<Guid>),
                     typeof(IdentityUserClaim<Guid>), typeof(IdentityUserLogin<Guid>),
                     typeof(IdentityUserToken<Guid>), typeof(IdentityRoleClaim<Guid>), typeof(DataProtectionKey),
                 })
        {
            ParaSnakeCase(modelBuilder.Entity(tipo).Metadata);
        }
    }

    private static void ConfigurarMarketplace(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<VehicleCategory>(e =>
        {
            e.ToTable("vehicle_categories");
            e.HasKey(c => c.Slug);
            e.Property(c => c.Slug).HasMaxLength(40);
            e.Property(c => c.Name).HasMaxLength(60);
            e.HasData(Referencia.Categorias);
        });

        modelBuilder.Entity<CatalogItem>(e =>
        {
            e.ToTable("catalog_items");
            e.HasKey(i => i.Slug);
            e.Property(i => i.Slug).HasMaxLength(40);
            e.Property(i => i.Name).HasMaxLength(80);
            e.Property(i => i.MinCategorySlug).HasMaxLength(40);
            e.HasOne(i => i.MinCategory).WithMany().HasForeignKey(i => i.MinCategorySlug).OnDelete(DeleteBehavior.Restrict);
            e.HasData(Referencia.Itens);
        });

        modelBuilder.Entity<Pricing>(e =>
        {
            e.ToTable("pricing", t => t.HasCheckConstraint("ck_pricing_linha_unica", "id = 1"));
            e.HasKey(p => p.Id);
            e.Property(p => p.Id).ValueGeneratedNever();
            e.HasData(Referencia.Tarifas);
        });

        modelBuilder.Entity<Driver>(e =>
        {
            e.ToTable("drivers");
            e.HasKey(d => d.UserId);
            e.Property(d => d.LicenseNumber).HasMaxLength(20);
            e.Property(d => d.Status).HasMaxLength(20);
            e.Property(d => d.UpdatedAt).HasColumnType(TipoInstante).HasDefaultValueSql("NOW()").ValueGeneratedNever();
            e.Property(d => d.Cpf).HasMaxLength(11);
            e.Property(d => d.City).HasMaxLength(80);
            e.Property(d => d.LicenseCategory).HasMaxLength(3);
            e.Property(d => d.PixKey).HasMaxLength(77);
            e.Property(d => d.ReviewNote).HasMaxLength(500);
            e.Property(d => d.SubmittedAt).HasColumnType(TipoInstante);
            e.Property(d => d.ReviewedAt).HasColumnType(TipoInstante);
            e.HasOne(d => d.User).WithOne().HasForeignKey<Driver>(d => d.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(d => d.H3Cell);
            e.HasIndex(d => d.Status);
        });

        modelBuilder.Entity<DriverDocument>(e =>
        {
            e.ToTable("driver_documents");
            e.HasKey(d => d.Id);
            e.Property(d => d.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(d => d.Kind).HasMaxLength(20);
            e.Property(d => d.StoragePath).HasMaxLength(200);
            e.Property(d => d.ContentType).HasMaxLength(40);
            e.Property(d => d.CreatedAt).HasColumnType(TipoInstante);
            e.HasOne(d => d.Driver).WithMany(m => m.Documents).HasForeignKey(d => d.DriverId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(d => new { d.DriverId, d.Kind }).IsUnique();
        });

        modelBuilder.Entity<CustomerProfile>(e =>
        {
            e.ToTable("customer_profiles");
            e.HasKey(c => c.UserId);
            e.Property(c => c.Kind).HasMaxLength(10);
            e.Property(c => c.Cnpj).HasMaxLength(14);
            e.Property(c => c.CompanyName).HasMaxLength(150);
            e.Property(c => c.CreatedAt).HasColumnType(TipoInstante);
            e.HasOne(c => c.User).WithOne().HasForeignKey<CustomerProfile>(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PhoneVerification>(e =>
        {
            e.ToTable("phone_verifications");
            e.HasKey(p => p.Id);
            e.Property(p => p.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(p => p.Phone).HasMaxLength(11);
            e.Property(p => p.CodeHash).HasMaxLength(64);
            e.Property(p => p.ExpiresAt).HasColumnType(TipoInstante);
            e.Property(p => p.ConsumedAt).HasColumnType(TipoInstante);
            e.Property(p => p.CreatedAt).HasColumnType(TipoInstante);
            e.HasOne<User>().WithMany().HasForeignKey(p => p.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(p => p.UserId);
        });

        modelBuilder.Entity<Quote>(e =>
        {
            e.ToTable("quotes");
            e.HasKey(q => q.Id);
            e.Property(q => q.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(q => q.TokenHash).HasMaxLength(64);
            e.Property(q => q.RequestJson).HasColumnType("jsonb");
            e.Property(q => q.ResultJson).HasColumnType("jsonb");
            e.Property(q => q.ExpiresAt).HasColumnType(TipoInstante);
            e.Property(q => q.CreatedAt).HasColumnType(TipoInstante);
            e.Property(q => q.UsedAt).HasColumnType(TipoInstante);
            e.HasOne<User>().WithMany().HasForeignKey(q => q.CustomerId).OnDelete(DeleteBehavior.SetNull);
            e.HasIndex(q => q.CreatedAt);
        });

        modelBuilder.Entity<Freight>(e =>
        {
            e.ToTable("freights");
            e.HasKey(f => f.Id);
            e.Property(f => f.Id).HasDefaultValueSql("gen_random_uuid()");
            foreach (var json in new[] { nameof(Freight.PickupJson), nameof(Freight.DropoffJson), nameof(Freight.ItemsJson), nameof(Freight.BreakdownJson) })
            {
                e.Property(json).HasColumnType("jsonb");
            }
            e.Property(f => f.CategorySlug).HasMaxLength(40);
            e.Property(f => f.Status).HasMaxLength(30);
            e.Property(f => f.DeliveryCode).HasMaxLength(4);
            e.Property(f => f.CreatedAt).HasColumnType(TipoInstante);
            e.Property(f => f.CancelledAt).HasColumnType(TipoInstante);
            e.HasOne(f => f.Customer).WithMany().HasForeignKey(f => f.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<Quote>().WithOne().HasForeignKey<Freight>(f => f.QuoteId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<VehicleCategory>().WithMany().HasForeignKey(f => f.CategorySlug).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(f => new { f.CustomerId, f.CreatedAt }).IsDescending(false, true);
            e.HasIndex(f => f.Status);
        });

        modelBuilder.Entity<FreightPhoto>(e =>
        {
            e.ToTable("freight_photos");
            e.HasKey(p => p.Id);
            e.Property(p => p.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(p => p.Moment).HasMaxLength(20);
            e.Property(p => p.StoragePath).HasMaxLength(200);
            e.Property(p => p.ContentType).HasMaxLength(40);
            e.Property(p => p.CreatedAt).HasColumnType(TipoInstante);
            e.HasOne(p => p.Freight).WithMany(f => f.Photos).HasForeignKey(p => p.FreightId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Payment>(e =>
        {
            e.ToTable("payments");
            e.HasKey(p => p.Id);
            e.Property(p => p.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(p => p.Method).HasMaxLength(10);
            e.Property(p => p.Status).HasMaxLength(20);
            e.Property(p => p.CardBrand).HasMaxLength(20);
            e.Property(p => p.CardLast4).HasMaxLength(4);
            e.Property(p => p.PixCode).HasMaxLength(300);
            e.Property(p => p.CreatedAt).HasColumnType(TipoInstante);
            e.Property(p => p.UpdatedAt).HasColumnType(TipoInstante);
            e.HasOne(p => p.Freight).WithOne(f => f.Payment).HasForeignKey<Payment>(p => p.FreightId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DriverVehicle>(e =>
        {
            e.ToTable("driver_vehicles");
            e.HasKey(v => v.Id);
            e.Property(v => v.Id).HasDefaultValueSql("gen_random_uuid()");
            e.Property(v => v.CategorySlug).HasMaxLength(40);
            e.Property(v => v.Plate).HasMaxLength(10);
            e.Property(v => v.Model).HasMaxLength(100);
            e.Property(v => v.CreatedAt).HasColumnType(TipoInstante).HasDefaultValueSql("NOW()").ValueGeneratedNever();
            e.HasOne(v => v.Driver).WithMany(d => d.Vehicles).HasForeignKey(v => v.DriverId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(v => v.Category).WithMany().HasForeignKey(v => v.CategorySlug).OnDelete(DeleteBehavior.Restrict);
            e.HasIndex(v => v.Plate).IsUnique();
        });

        foreach (var tipo in new[]
                 {
                     typeof(VehicleCategory), typeof(CatalogItem), typeof(Pricing), typeof(Driver), typeof(DriverVehicle),
                     typeof(DriverDocument), typeof(CustomerProfile), typeof(PhoneVerification), typeof(Quote),
                     typeof(Freight), typeof(FreightPhoto), typeof(Payment),
                 })
        {
            ParaSnakeCase(modelBuilder.Entity(tipo).Metadata);
        }
    }

    /// <summary>Coluna em snake_case a partir do nome da propriedade (PasswordHash → password_hash).</summary>
    private static void ParaSnakeCase(Microsoft.EntityFrameworkCore.Metadata.IMutableEntityType tipo)
    {
        foreach (var propriedade in tipo.GetProperties())
        {
            propriedade.SetColumnName(SnakeCase(propriedade.Name));
        }
    }

    public static string SnakeCase(string nome) =>
        System.Text.RegularExpressions.Regex.Replace(nome, "(?<=[a-z0-9])([A-Z])", "_$1").ToLowerInvariant();
}
