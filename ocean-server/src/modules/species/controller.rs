use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_roles},
        species::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::list_species))
        .routes(routes!(service::list_species_for_map))
        .routes(routes!(service::list_species_groups))
        .routes(routes!(service::list_threatened_levels))
        .routes(routes!(service::get_species_detail));

    let admin_routes = OpenApiRouter::new()
        .routes(routes!(service::create_species))
        .routes(routes!(service::bulk_create_species))
        .routes(routes!(service::bulk_update_species, service::bulk_delete_species))
        .routes(routes!(service::update_species, service::delete_species))
        .route_layer(require_roles(&[UserRole::Operator]))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
