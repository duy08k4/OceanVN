use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_any_permissions, require_auth, require_roles},
        media::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    OpenApiRouter::new()
        .routes(
            routes!(service::create_cloudinary_signature).layer(require_any_permissions(&[
                "media::asset::sign",
                "species::record::create",
                "species::record::bulk_create",
                "species::record::update",
                "posts::record::create",
                "posts::record::update",
                "org::member::create",
                "org::member::update",
                "org::contributor::create",
                "org::contributor::update",
                "org::partner::create",
                "org::partner::update",
                "org::qr::create",
                "org::qr::update",
                "documents::record::create",
                "documents::record::update",
            ])),
        )
        .routes(
            routes!(service::delete_cloudinary_assets).layer(require_any_permissions(&[
                "media::asset::delete",
                "species::record::bulk_create",
                "species::record::bulk_delete",
                "species::record::delete",
                "species::record::update",
                "posts::record::delete",
                "posts::record::update",
                "org::member::update",
                "org::member::delete",
                "org::contributor::update",
                "org::contributor::delete",
                "org::partner::update",
                "org::partner::delete",
                "org::qr::update",
                "org::qr::delete",
                "documents::record::delete",
            ])),
        )
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth())
}
