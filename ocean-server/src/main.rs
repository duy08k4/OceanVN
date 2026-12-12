mod config;
mod middleware;
mod modules;
mod utils;

use axum::{
    Router,
};  

use dotenvy::{self};

use crate::{config::{db, state::AppState}, modules::{auth, keep_alive}};

#[tokio::main]
async fn main() {
    // Read environment variables
    dotenvy::dotenv().ok();

    let port = dotenvy::var("PORT").unwrap();
    let pool = db::connect().await.expect("Error: Not to connect the database");
    // let jwt_secret_key = dotenvy::var("JWT_SECRET_KEY").unwrap();

    // App state
    let state = AppState {
        db: pool,
        // jwt_secret: jwt_secret_key
    };

    // Router
    let app = Router::new()
    .merge(auth::controller::router())
    .merge(keep_alive::controller::router())
    .with_state(state);

    // run our app with hyper, listening globally on port 3000
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{}", port)).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}