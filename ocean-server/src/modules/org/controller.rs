use utoipa_axum::{router::OpenApiRouter, routes};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        auth::middleware::{require_auth, require_roles},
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
        .routes(routes!(service::upsert_organization))
        .routes(routes!(service::create_member))
        .routes(routes!(service::update_member, service::delete_member))
        .routes(routes!(service::create_contributor))
        .routes(routes!(
            service::update_contributor,
            service::delete_contributor
        ))
        .routes(routes!(service::create_partner))
        .routes(routes!(service::update_partner, service::delete_partner))
        .routes(routes!(service::get_admin_contributions))
        .routes(routes!(service::create_contribution_qr))
        .routes(routes!(
            service::update_contribution_qr,
            service::delete_contribution_qr
        ))
        .routes(routes!(service::upsert_contribution_form))
        .routes(routes!(service::delete_contribution_form))
        .route_layer(require_roles(&[UserRole::Operator]))
        .route_layer(require_auth());

    public_routes.merge(admin_routes)
}
