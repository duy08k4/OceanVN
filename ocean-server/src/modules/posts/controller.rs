use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_permissions, require_roles},
        posts::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::list_posts))
        .routes(routes!(service::get_post_detail));

    let admin_routes = OpenApiRouter::new()
        .routes(routes!(service::list_admin_posts).layer(require_permissions(&["posts::record::list"])))
        .routes(routes!(service::create_post).layer(require_permissions(&["posts::record::create"])))
        .routes(
            routes!(service::get_admin_post_detail)
                .layer(require_permissions(&["posts::record::read"])),
        )
        .routes(routes!(service::update_post).layer(require_permissions(&["posts::record::update"])))
        .routes(routes!(service::delete_post).layer(require_permissions(&["posts::record::delete"])))
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
