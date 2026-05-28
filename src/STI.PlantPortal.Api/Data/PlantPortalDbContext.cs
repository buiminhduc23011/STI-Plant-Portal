using Microsoft.EntityFrameworkCore;
using STI.PlantPortal.Api.Models;

namespace STI.PlantPortal.Api.Data;

public sealed class PlantPortalDbContext(DbContextOptions<PlantPortalDbContext> options)
    : DbContext(options)
{
    public DbSet<PortalApplication> Applications => Set<PortalApplication>();
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<PortalApplication>(entity =>
        {
            entity.ToTable("Applications");
            entity.HasIndex(app => app.Slug).IsUnique();
            entity.Property(app => app.Name).HasMaxLength(120).IsRequired();
            entity.Property(app => app.Slug).HasMaxLength(80).IsRequired();
            entity.Property(app => app.Url).HasMaxLength(2048).IsRequired();
            entity.Property(app => app.Description).HasMaxLength(500);
            entity.Property(app => app.LogoPath).HasMaxLength(512);
            entity.Property(app => app.Category).HasMaxLength(40).IsRequired();
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("Users");
            entity.HasIndex(user => user.Username).IsUnique();
            entity.Property(user => user.Username).HasMaxLength(80).IsRequired();
            entity.Property(user => user.PasswordHash).HasMaxLength(512).IsRequired();
            entity.Property(user => user.Role).HasMaxLength(40).IsRequired();
        });
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.Entity is not PortalApplication && entry.Entity is not User)
            {
                continue;
            }

            if (entry.State == EntityState.Added)
            {
                entry.Property(nameof(PortalApplication.CreatedAt)).CurrentValue = now;
                entry.Property(nameof(PortalApplication.UpdatedAt)).CurrentValue = now;
            }

            if (entry.State == EntityState.Modified)
            {
                entry.Property(nameof(PortalApplication.UpdatedAt)).CurrentValue = now;
            }
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}
