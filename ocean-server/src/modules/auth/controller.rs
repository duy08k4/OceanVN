use axum::{Router, routing::post};


use crate::{config::state::AppState, modules::auth::service::AdminService};

// Route path
pub struct RoutePaths {  }
impl RoutePaths {
    // pub const ADMIN_LOGIN:&str = "/auth/admin/login";
    pub const ADMIN_REGISTER:&str = "/auth/admin/register";
}

pub fn router () -> Router<AppState> {
    Router::new().route(RoutePaths::ADMIN_REGISTER, post(AdminService::register))
}