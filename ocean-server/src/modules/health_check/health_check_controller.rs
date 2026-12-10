use axum::{
    Router,
    routing::get
};


const CONTROLLER_PATH:&'static str = "health_check";

pub fn router () -> Router {
    Router::new()
        .route(&format!("/{}/keep-alive-render", CONTROLLER_PATH), get(|| async { "Render: Keep alive" }))
}