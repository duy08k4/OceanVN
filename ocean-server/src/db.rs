use sqlx::{postgres::PgPoolOptions, PgPool};
use std::time::Duration;

pub async fn connect() -> Result<PgPool, sqlx::Error> {
    let database_url = std::env::var("DATABASE_URL")
        .expect("Can't connect to your database");

    PgPoolOptions::new()
        .max_connections(15)
        .acquire_timeout(Duration::from_secs(10))
        .connect(&database_url)
        .await
}