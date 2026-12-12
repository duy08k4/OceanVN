use axum::{Router, extract::State, routing::get};

use crate::config::state::AppState;

struct RoutePaths {}
impl RoutePaths {
    const RENDER:&str = "/keep-alive/render";
    const AVIEN:&str = "/keep-alive/avien";
}

// 
async fn avien_keep_alive ( State(state): State<AppState> ) -> &'static str {
    let _ = sqlx::query_scalar::<_,i32>("SELECT 1").fetch_one(&state.db).await;
    "Avien"
}

pub fn router () -> Router<AppState> {
    Router::new()
        .route(RoutePaths::RENDER, get(|| async { "Render" }))
        .route(RoutePaths::AVIEN, get(avien_keep_alive))
}