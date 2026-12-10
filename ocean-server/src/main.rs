use axum::{
    Router
};

mod modules;

use crate::modules::health_check::health_check_controller;

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    // build our application with a single route
    let port = std::env::var("PORT")
    .unwrap_or("10000".to_string())
    .parse::<u16>()
    .unwrap();

    let address = format!("0.0.0.0:{}", port);

    let app = Router::new()
        .merge(health_check_controller::router());

    // run our app with hyper, listening globally on port 3001
    let listener = tokio::net::TcpListener::bind(&address).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
