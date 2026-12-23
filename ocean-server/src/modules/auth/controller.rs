use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::auth::{
        middleware::{require_auth, require_roles},
        service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::admin_login))
        .routes(routes!(service::admin_refresh))
        .routes(routes!(service::logout))
        .routes(routes!(service::verify_email))
        .routes(routes!(service::resend_verification))
        .routes(routes!(service::forgot_password))
        .routes(routes!(service::reset_password));

    let protected_routes = OpenApiRouter::new()
        .routes(routes!(service::get_me, service::update_me))
        .routes(routes!(service::change_password))
        .route_layer(require_auth());

    let superadmin_routes = OpenApiRouter::new()
        .routes(routes!(service::admin_register))
        .route_layer(require_roles(UserRole::TOP_ADMIN_ROLES))
        .route_layer(require_auth());

    public_routes
        .merge(protected_routes)
        .merge(superadmin_routes)
}
