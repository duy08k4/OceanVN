use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_permissions, require_roles},
        users::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let operator_routes = OpenApiRouter::new()
        .routes(
            routes!(service::list_admin_users)
                .layer(require_permissions(&["users::account::list"])),
        )
        .routes(
            routes!(service::get_admin_user_detail)
                .layer(require_permissions(&["users::account::read"])),
        )
        .routes(
            routes!(service::update_user_profile)
                .layer(require_permissions(&["users::profile::update"])),
        )
        .routes(
            routes!(service::update_user_status)
                .layer(require_permissions(&["users::status::update"])),
        )
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth());

    let superadmin_routes = OpenApiRouter::new()
        .routes(routes!(service::update_user_role))
        .route_layer(require_roles(UserRole::TOP_ADMIN_ROLES))
        .route_layer(require_auth());

    operator_routes.merge(superadmin_routes)
}
