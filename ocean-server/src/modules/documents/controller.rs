use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_permissions, require_roles},
        documents::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::list_documents))
        .routes(routes!(service::list_document_localities))
        .routes(routes!(service::get_document_detail));

    let admin_routes = OpenApiRouter::new()
        .routes(
            routes!(service::create_document)
                .layer(require_permissions(&["documents::record::create"])),
        )
        .routes(
            routes!(service::update_document)
                .layer(require_permissions(&["documents::record::update"])),
        )
        .routes(
            routes!(service::delete_document)
                .layer(require_permissions(&["documents::record::delete"])),
        )
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
