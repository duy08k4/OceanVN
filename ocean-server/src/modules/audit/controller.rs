use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        audit::service,
        auth::middleware::{require_auth, require_permissions, require_roles},
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(routes!(service::list_audit_logs).layer(require_permissions(&["audit::log::list"])))
        .routes(
            routes!(service::list_audit_log_filters)
                .layer(require_permissions(&["audit::log::list"])),
        )
        .routes(
            routes!(service::get_audit_log_detail)
                .layer(require_permissions(&["audit::log::read"])),
        )
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth())
}
