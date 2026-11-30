using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace FleetApi.Migrations
{
    /// <inheritdoc />
    public partial class MarketplaceFase0 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "data_protection_keys",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    friendly_name = table.Column<string>(type: "text", nullable: true),
                    xml = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_data_protection_keys", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "pricing",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false),
                    helper_cents = table.Column<int>(type: "integer", nullable: false),
                    per_floor_cents = table.Column<int>(type: "integer", nullable: false),
                    platform_fee_percent = table.Column<int>(type: "integer", nullable: false),
                    wait_per_minute_cents = table.Column<int>(type: "integer", nullable: false),
                    wait_tolerance_minutes = table.Column<int>(type: "integer", nullable: false),
                    quote_validity_minutes = table.Column<int>(type: "integer", nullable: false),
                    surge_min_tenths = table.Column<int>(type: "integer", nullable: false),
                    surge_max_tenths = table.Column<int>(type: "integer", nullable: false),
                    declared_value_max_cents = table.Column<int>(type: "integer", nullable: false),
                    cancellation_fee_percent = table.Column<int>(type: "integer", nullable: false),
                    cancellation_fee_min_cents = table.Column<int>(type: "integer", nullable: false),
                    free_cancel_minutes_after_accept = table.Column<int>(type: "integer", nullable: false),
                    helper_required_above_kg = table.Column<int>(type: "integer", nullable: false),
                    volume_slack_percent = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_pricing", x => x.id);
                    table.CheckConstraint("ck_pricing_linha_unica", "id = 1");
                });

            migrationBuilder.CreateTable(
                name: "roles",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_roles", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "users",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()"),
                    user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    email_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: true),
                    security_stamp = table.Column<string>(type: "text", nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true),
                    phone_number = table.Column<string>(type: "text", nullable: true),
                    phone_number_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    two_factor_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    lockout_end = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lockout_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    access_failed_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_users", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "vehicle_categories",
                columns: table => new
                {
                    slug = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    max_item_length_cm = table.Column<int>(type: "integer", nullable: false),
                    max_weight_kg = table.Column<int>(type: "integer", nullable: false),
                    max_volume_liters = table.Column<int>(type: "integer", nullable: false),
                    base_fare_cents = table.Column<int>(type: "integer", nullable: false),
                    per_km_cents = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_vehicle_categories", x => x.slug);
                });

            migrationBuilder.CreateTable(
                name: "role_claims",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    role_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_role_claims", x => x.id);
                    table.ForeignKey(
                        name: "FK_role_claims_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "roles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "drivers",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    license_number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    online = table.Column<bool>(type: "boolean", nullable: false),
                    available = table.Column<bool>(type: "boolean", nullable: false),
                    h3_cell = table.Column<long>(type: "bigint", nullable: true),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_drivers", x => x.user_id);
                    table.ForeignKey(
                        name: "FK_drivers_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_claims",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_claims", x => x.id);
                    table.ForeignKey(
                        name: "FK_user_claims_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_logins",
                columns: table => new
                {
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    provider_key = table.Column<string>(type: "text", nullable: false),
                    provider_display_name = table.Column<string>(type: "text", nullable: true),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_logins", x => new { x.login_provider, x.provider_key });
                    table.ForeignKey(
                        name: "FK_user_logins_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_roles",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    role_id = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_roles", x => new { x.user_id, x.role_id });
                    table.ForeignKey(
                        name: "FK_user_roles_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "roles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_user_roles_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "user_tokens",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_user_tokens", x => new { x.user_id, x.login_provider, x.name });
                    table.ForeignKey(
                        name: "FK_user_tokens_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "catalog_items",
                columns: table => new
                {
                    slug = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    name = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    sort_order = table.Column<int>(type: "integer", nullable: false),
                    volume_liters = table.Column<int>(type: "integer", nullable: false),
                    weight_kg = table.Column<int>(type: "integer", nullable: false),
                    max_length_cm = table.Column<int>(type: "integer", nullable: false),
                    min_category_slug = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: true),
                    requires_helper = table.Column<bool>(type: "boolean", nullable: false),
                    fragile = table.Column<bool>(type: "boolean", nullable: false),
                    must_stay_upright = table.Column<bool>(type: "boolean", nullable: false),
                    is_custom = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_catalog_items", x => x.slug);
                    table.ForeignKey(
                        name: "FK_catalog_items_vehicle_categories_min_category_slug",
                        column: x => x.min_category_slug,
                        principalTable: "vehicle_categories",
                        principalColumn: "slug",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "driver_vehicles",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false, defaultValueSql: "gen_random_uuid()"),
                    driver_id = table.Column<Guid>(type: "uuid", nullable: false),
                    category_slug = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    plate = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    model = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "NOW()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_driver_vehicles", x => x.id);
                    table.ForeignKey(
                        name: "FK_driver_vehicles_drivers_driver_id",
                        column: x => x.driver_id,
                        principalTable: "drivers",
                        principalColumn: "user_id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_driver_vehicles_vehicle_categories_category_slug",
                        column: x => x.category_slug,
                        principalTable: "vehicle_categories",
                        principalColumn: "slug",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "catalog_items",
                columns: new[] { "slug", "fragile", "is_custom", "max_length_cm", "min_category_slug", "must_stay_upright", "name", "requires_helper", "sort_order", "volume_liters", "weight_kg" },
                values: new object[,]
                {
                    { "caixa_g", false, false, 60, null, false, "Caixa G (60 × 50 × 50 cm)", false, 3, 150, 30 },
                    { "caixa_m", false, false, 50, null, false, "Caixa M (50 × 40 × 40 cm)", false, 2, 80, 20 },
                    { "caixa_p", false, false, 40, null, false, "Caixa P (40 × 30 × 30 cm)", false, 1, 40, 10 },
                    { "fogao_4_bocas", false, false, 90, null, false, "Fogão 4 bocas", false, 5, 250, 35 },
                    { "maquina_lavar", false, false, 100, null, false, "Máquina de lavar", true, 6, 350, 70 },
                    { "outro", false, true, 0, null, false, "Outro (informe medidas, peso e foto)", false, 99, 0, 0 },
                    { "tv_55", true, false, 130, null, true, "TV até 55 polegadas", false, 4, 150, 20 }
                });

            migrationBuilder.InsertData(
                table: "pricing",
                columns: new[] { "id", "cancellation_fee_min_cents", "cancellation_fee_percent", "declared_value_max_cents", "free_cancel_minutes_after_accept", "helper_cents", "helper_required_above_kg", "per_floor_cents", "platform_fee_percent", "quote_validity_minutes", "surge_max_tenths", "surge_min_tenths", "volume_slack_percent", "wait_per_minute_cents", "wait_tolerance_minutes" },
                values: new object[] { 1, 1000, 20, 500000, 2, 5000, 50, 1500, 20, 10, 20, 10, 30, 100, 15 });

            migrationBuilder.InsertData(
                table: "vehicle_categories",
                columns: new[] { "slug", "base_fare_cents", "max_item_length_cm", "max_volume_liters", "max_weight_kg", "name", "per_km_cents", "sort_order" },
                values: new object[,]
                {
                    { "caminhao_3_4", 12000, 450, 20000, 3500, "Caminhão 3/4", 500, 4 },
                    { "carro", 1500, 100, 400, 200, "Carro", 180, 1 },
                    { "utilitario", 3000, 180, 3000, 650, "Utilitário", 250, 2 },
                    { "van", 6000, 300, 10000, 1500, "Van", 350, 3 }
                });

            migrationBuilder.InsertData(
                table: "catalog_items",
                columns: new[] { "slug", "fragile", "is_custom", "max_length_cm", "min_category_slug", "must_stay_upright", "name", "requires_helper", "sort_order", "volume_liters", "weight_kg" },
                values: new object[,]
                {
                    { "colchao_casal", false, false, 190, "van", false, "Colchão de casal", false, 9, 500, 25 },
                    { "geladeira_duplex", false, false, 190, "van", true, "Geladeira duplex", true, 7, 700, 80 },
                    { "sofa_3_lugares", false, false, 210, "van", false, "Sofá de 3 lugares", true, 8, 1500, 60 }
                });

            migrationBuilder.CreateIndex(
                name: "IX_catalog_items_min_category_slug",
                table: "catalog_items",
                column: "min_category_slug");

            migrationBuilder.CreateIndex(
                name: "IX_driver_vehicles_category_slug",
                table: "driver_vehicles",
                column: "category_slug");

            migrationBuilder.CreateIndex(
                name: "IX_driver_vehicles_driver_id",
                table: "driver_vehicles",
                column: "driver_id");

            migrationBuilder.CreateIndex(
                name: "IX_driver_vehicles_plate",
                table: "driver_vehicles",
                column: "plate",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_drivers_h3_cell",
                table: "drivers",
                column: "h3_cell");

            migrationBuilder.CreateIndex(
                name: "IX_role_claims_role_id",
                table: "role_claims",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "RoleNameIndex",
                table: "roles",
                column: "normalized_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_user_claims_user_id",
                table: "user_claims",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_logins_user_id",
                table: "user_logins",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_roles_role_id",
                table: "user_roles",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "EmailIndex",
                table: "users",
                column: "normalized_email");

            migrationBuilder.CreateIndex(
                name: "UserNameIndex",
                table: "users",
                column: "normalized_user_name",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "catalog_items");

            migrationBuilder.DropTable(
                name: "data_protection_keys");

            migrationBuilder.DropTable(
                name: "driver_vehicles");

            migrationBuilder.DropTable(
                name: "pricing");

            migrationBuilder.DropTable(
                name: "role_claims");

            migrationBuilder.DropTable(
                name: "user_claims");

            migrationBuilder.DropTable(
                name: "user_logins");

            migrationBuilder.DropTable(
                name: "user_roles");

            migrationBuilder.DropTable(
                name: "user_tokens");

            migrationBuilder.DropTable(
                name: "drivers");

            migrationBuilder.DropTable(
                name: "vehicle_categories");

            migrationBuilder.DropTable(
                name: "roles");

            migrationBuilder.DropTable(
                name: "users");
        }
    }
}
