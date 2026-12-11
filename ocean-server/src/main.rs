mod modules;
mod state;
mod db;


use axum::{ Router };
use crate::{modules::health_check::health_check_controller, state::AppState};

#[tokio::main]
async fn main() {
    // dotenv activate
    dotenvy::dotenv().ok();

    // Server address
    let port = std::env::var("PORT")
    .unwrap_or("10000".to_string())
    .parse::<u16>()
    .unwrap();

    let address = format!("0.0.0.0:{}", port);

    // Database connection
    let pool = db::connect().await.expect("Cannot connect to database");

    // AppState
    let state = AppState {
        db: pool
    };

    // App router
    let app = Router::new()
        .merge(health_check_controller::router())
        .with_state(state);

    // run our app with hyper, listening globally on port 3001
    let listener = tokio::net::TcpListener::bind(&address).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
