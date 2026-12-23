use utoipa_axum::{
    router::{OpenApiRouter, UtoipaMethodRouterExt},
    routes,
};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_permissions, require_roles},
        org::service,
    },
};

pub fn router() -> OpenApiRouter<AppState> {
    let public_routes = OpenApiRouter::new()
        .routes(routes!(service::get_organization))
        .routes(routes!(service::list_members))
        .routes(routes!(service::list_contributors))
        .routes(routes!(service::list_partners))
        .routes(routes!(service::get_public_contributions));

    let admin_routes = OpenApiRouter::new()
        .routes(routes!(service::upsert_organization).layer(require_permissions(&["org::info::update"])))
        .routes(routes!(service::list_admin_members))
        .routes(routes!(service::create_member).layer(require_permissions(&["org::member::create"])))
        .routes(routes!(service::update_member).layer(require_permissions(&["org::member::update"])))
        .routes(routes!(service::delete_member).layer(require_permissions(&["org::member::delete"])))
        .routes(routes!(service::list_admin_contributors))
        .routes(
            routes!(service::create_contributor)
                .layer(require_permissions(&["org::contributor::create"])),
        )
        .routes(
            routes!(service::update_contributor)
                .layer(require_permissions(&["org::contributor::update"])),
        )
        .routes(
            routes!(service::delete_contributor)
                .layer(require_permissions(&["org::contributor::delete"])),
        )
        .routes(routes!(service::list_admin_partners))
        .routes(routes!(service::create_partner).layer(require_permissions(&["org::partner::create"])))
        .routes(routes!(service::update_partner).layer(require_permissions(&["org::partner::update"])))
        .routes(routes!(service::delete_partner).layer(require_permissions(&["org::partner::delete"])))
        .routes(
            routes!(service::get_admin_contributions)
                .layer(require_permissions(&["org::contribution::list"])),
        )
        .routes(
            routes!(service::create_contribution_qr)
                .layer(require_permissions(&["org::qr::create"])),
        )
        .routes(
            routes!(service::update_contribution_qr)
                .layer(require_permissions(&["org::qr::update"])),
        )
        .routes(
            routes!(service::delete_contribution_qr)
                .layer(require_permissions(&["org::qr::delete"])),
        )
        .routes(
            routes!(service::upsert_contribution_form)
                .layer(require_permissions(&["org::form::upsert"])),
        )
        .routes(
            routes!(service::delete_contribution_form)
                .layer(require_permissions(&["org::form::delete"])),
        )
        .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
