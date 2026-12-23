use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_roles},
        perm::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(service::list_perm_groups))
        .routes(routes!(service::get_user_permissions))
        .routes(routes!(service::list_available_permissions))
        .routes(routes!(service::update_perm_group))
        .routes(routes!(service::remove_perm_group))
        .routes(routes!(service::assign_permission))
        .routes(routes!(service::unassign_permision))
        .route_layer(require_roles(UserRole::TOP_ADMIN_ROLES))
        .route_layer(require_auth())
}
