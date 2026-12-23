use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_permissions, require_roles},
        species::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::list_species))
        .routes(routes!(service::get_species_summary))
        .routes(routes!(service::list_species_for_map))
        .routes(routes!(service::list_species_groups))
        .routes(routes!(service::list_threatened_levels))
        .routes(routes!(service::get_species_detail));

    let admin_routes = OpenApiRouter::new()
        .routes(routes!(service::create_species).layer(require_permissions(&["species::record::create"])))
        .routes(
            routes!(service::bulk_create_species)
                .layer(require_permissions(&["species::record::bulk_create"])),
        )
        .routes(
            routes!(service::bulk_update_species)
                .layer(require_permissions(&["species::record::bulk_update"])),
        )
        .routes(
            routes!(service::bulk_patch_species)
                .layer(require_permissions(&["species::record::bulk_update"])),
        )
        .routes(
            routes!(service::bulk_delete_species)
                .layer(require_permissions(&["species::record::bulk_delete"])),
        )
        .routes(
            routes!(service::create_threatened_level)
                .layer(require_permissions(&["species::threatened_level::create"])),
        )
        .routes(
            routes!(service::update_threatened_level)
                .layer(require_permissions(&["species::threatened_level::update"])),
        )
        .routes(
            routes!(service::delete_threatened_level)
                .layer(require_permissions(&["species::threatened_level::delete"])),
        )
        .routes(routes!(service::update_species).layer(require_permissions(&["species::record::update"])))
        .routes(routes!(service::delete_species).layer(require_permissions(&["species::record::delete"])))
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
