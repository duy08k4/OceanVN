mod config;
mod middleware;
mod modules;
mod utils;

use std::net::SocketAddr;

use dotenvy::{self};
use utoipa::{
    Modify, OpenApi,
    openapi::security::{HttpAuthScheme, HttpBuilder, SecurityScheme},
};
use utoipa_axum::router::OpenApiRouter;
use utoipa_scalar::{Scalar, Servable};
use crate::{config::{db, state::AppState}, modules::{audit, auth, documents, keep_alive, media, org, perm, posts, species, users}};

#[tokio::main]
async fn main() {
     // Swagger
    struct SecurityAddon;

    impl Modify for SecurityAddon {
        fn modify(&self, openapi: &mut utoipa::openapi::OpenApi) {
            if let Some(components) = openapi.components.as_mut() {
                components.add_security_scheme(
                    "bearer_auth",
                    SecurityScheme::Http(
                        HttpBuilder::new()
                            .scheme(HttpAuthScheme::Bearer)
                            .bearer_format("JWT")
                            .build(),
                    ),
                );
            }
        }
    }

    #[derive(OpenApi)]
    #[openapi(
        info(title = "OceanVN API", version = "0.1.0"),
        modifiers(&SecurityAddon)
    )]
    struct ApiDoc;

    // Read environment variables
    dotenvy::dotenv().ok();

    let port = dotenvy::var("PORT").unwrap();
    let pool = db::connect().await.expect("Error: Not to connect the database");
    let jwt_secret_key = dotenvy::var("JWT_SECRET_KEY").unwrap();

    // App state
    let state = AppState {
        db: pool,
        jwt_secret: jwt_secret_key
    };

    // Router
    let (router, api) = OpenApiRouter::with_openapi(ApiDoc::openapi())
        .merge(audit::controller::router())
        .merge(auth::controller::router())
        .merge(documents::controller::router())
        .merge(media::controller::router())
        .merge(org::controller::router())
        .merge(perm::controller::router())
        .merge(posts::controller::router())
        .merge(species::controller::router())
        .merge(users::controller::router())
        .split_for_parts();

    let rate_limiter = middleware::rate_limit::RateLimiter::from_env();
    let enable_api_docs = middleware::rate_limit::parse_bool_env(
        std::env::var("ENABLE_API_DOCS").ok().as_deref(),
        cfg!(debug_assertions),
    );

    let app = router
        .layer(axum::middleware::from_fn_with_state(
            rate_limiter,
            middleware::rate_limit::rate_limit_middleware,
        ))
        .merge(keep_alive::controller::router());

    let app = if enable_api_docs {
        app.merge(Scalar::with_url("/scalar", api))
    } else {
        app
    };

    let app = app
        .layer(axum::Extension(state.clone()))
        .layer(middleware::cors::build_cors_layer())
        .with_state(state);

    // run our app with hyper, listening globally on port 3000
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{}", port)).await.unwrap();
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .await
    .unwrap();
}