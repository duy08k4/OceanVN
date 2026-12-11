use axum::{
    Router,
    routing::get
};

use crate::state::AppState;


const CONTROLLER_PATH:&'static str = "health_check";

pub fn router () -> Router<AppState> {
    Router::new()
        .route(&format!("/{}/keep-alive-render", CONTROLLER_PATH), get(|| async { "Render: Keep alive" }))
}