use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{
    config::state::AppState,
    modules::auth::{middleware::require_auth, service},
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::admin_register))
        .routes(routes!(service::admin_login))
        .routes(routes!(service::admin_refresh))
        .routes(routes!(service::logout));

    let protected_routes = OpenApiRouter::new()
        .routes(routes!(service::get_me, service::update_me))
        .routes(routes!(service::change_password))
        .route_layer(require_auth());

    public_routes.merge(protected_routes)
}