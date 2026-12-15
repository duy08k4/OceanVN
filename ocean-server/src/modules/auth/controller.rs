use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{config::state::AppState, modules::auth::service};

pub fn router () -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
    .routes(routes!(service::admin_register))
    .routes(routes!(service::admin_login))
}