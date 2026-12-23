#[cfg(test)]
mod tests {
    use axum::{
        Extension, Json,
        body::Body,
        extract::{Path, State},
        http::{Method, Request, StatusCode, header::AUTHORIZATION},
    };
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::{
            r#enum::{AccountStatus, UserRole},
            state::AppState,
        },
        modules::{
            audit::service::AuditContext,
            auth::middleware::AuthUser,
            users::{
                controller,
                dto::{
                    AccountStatusFilter, AdminUpdateUserRequest, UpdateUserRoleRequest,
                    UpdateUserStatusRequest, UserRoleFilter, UserSortOrder,
                },
                service::{
                    ensure_superadmin_guard, get_admin_user_detail, update_user_profile,
                    update_user_role, update_user_status, validate_target_status,
                },
            },
        },
    };

    fn lazy_state() -> AppState {
        let pool = PgPoolOptions::new()
            .connect_lazy("postgres://user:pass@localhost:5432/db")
            .unwrap();
        AppState {
            db: pool,
            jwt_secret: "test-secret".into(),
        }
    }

    fn make_actor(role: UserRole) -> AuthUser {
        AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440010".into(),
            user_id: "550e8400-e29b-41d4-a716-446655440020".into(),
            role: Some(role),
            permissions: vec![],
            must_change_password: false,
        }
    }

    #[test]
    fn validates_target_status_role_filters_and_superadmin_guards() {
        assert_eq!(
            validate_target_status(AccountStatus::Active).unwrap(),
            AccountStatus::Active
        );
        assert_eq!(
            validate_target_status(AccountStatus::Blocked).unwrap(),
            AccountStatus::Blocked
        );
        assert_eq!(
            validate_target_status(AccountStatus::PendingVerification)
                .unwrap_err()
                .0,
            StatusCode::BAD_REQUEST
        );

        assert!(ensure_superadmin_guard(
            Some(UserRole::Operator),
            Some(UserRole::User),
            Some(UserRole::Operator),
        )
        .is_ok());
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Operator),
                Some(UserRole::Superadmin),
                None,
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Operator),
                Some(UserRole::User),
                Some(UserRole::Superadmin),
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert!(ensure_superadmin_guard(
            Some(UserRole::Superadmin),
            Some(UserRole::Superadmin),
            Some(UserRole::Operator),
        )
        .is_ok());

        // Role hierarchy protections around LeadDeveloper, Superadmin, Developer, Operator, Member
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Superadmin),
                Some(UserRole::LeadDeveloper),
                None,
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Superadmin),
                Some(UserRole::Developer),
                Some(UserRole::LeadDeveloper),
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::LeadDeveloper),
                Some(UserRole::Developer),
                Some(UserRole::LeadDeveloper),
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert!(ensure_superadmin_guard(
            Some(UserRole::LeadDeveloper),
            Some(UserRole::Superadmin),
            Some(UserRole::Operator),
        )
        .is_ok());
        assert!(ensure_superadmin_guard(
            Some(UserRole::LeadDeveloper),
            Some(UserRole::Developer),
            Some(UserRole::Superadmin),
        )
        .is_ok());
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Developer),
                Some(UserRole::Superadmin),
                None,
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Operator),
                Some(UserRole::Developer),
                None,
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            ensure_superadmin_guard(
                Some(UserRole::Member),
                Some(UserRole::Operator),
                None,
            )
            .unwrap_err()
            .0,
            StatusCode::FORBIDDEN
        );
        assert!(ensure_superadmin_guard(
            Some(UserRole::Developer),
            Some(UserRole::Member),
            None,
        )
        .is_ok());

        assert_eq!(UserRoleFilter::All.as_filter_str(), None);
        assert_eq!(
            UserRoleFilter::LeadDeveloper.as_filter_str(),
            Some("lead_developer")
        );
        assert_eq!(UserRoleFilter::Developer.as_filter_str(), Some("developer"));
        assert_eq!(UserRoleFilter::Operator.as_filter_str(), Some("operator"));
        assert_eq!(UserRoleFilter::Member.as_filter_str(), Some("member"));
        assert_eq!(AccountStatusFilter::All.as_filter_str(), None);
        assert_eq!(
            AccountStatusFilter::PendingVerification.as_filter_str(),
            Some("pending_verification")
        );
        assert_eq!(UserSortOrder::Newest.as_str(), "newest");
        assert_eq!(UserSortOrder::Oldest.as_str(), "oldest");
        assert_eq!(UserSortOrder::NameAsc.as_str(), "name_asc");
    }

    #[tokio::test]
    async fn all_admin_user_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        for (method, path) in [
            (Method::GET, "/admin/users".to_string()),
            (Method::GET, format!("/admin/users/{sample_id}")),
            (Method::PATCH, format!("/admin/users/{sample_id}")),
            (Method::PATCH, format!("/admin/users/{sample_id}/status")),
            (Method::PATCH, format!("/admin/users/{sample_id}/role")),
        ] {
            let unauth = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method.clone())
                        .uri(&path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED, "{method} {path}");

            let invalid_jwt = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method.clone())
                        .uri(&path)
                        .header(AUTHORIZATION, "Bearer bad.jwt")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(
                invalid_jwt.status(),
                StatusCode::UNAUTHORIZED,
                "{method} {path}"
            );
        }
    }

    #[tokio::test]
    async fn handlers_enforce_validation_and_self_guards_before_db() {
        let state = lazy_state();
        let operator = make_actor(UserRole::Operator);

        assert_eq!(
            get_admin_user_detail(State(state.clone()), Path("bad-id".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            update_user_status(
                State(state.clone()),
                Extension(operator.clone()),
                AuditContext::default(),
                Path("550e8400-e29b-41d4-a716-446655440000".into()),
                Json(UpdateUserStatusRequest {
                    status: AccountStatus::PendingVerification,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_user_role(
                State(state.clone()),
                Extension(operator.clone()),
                AuditContext::default(),
                Path("not-a-uuid".into()),
                Json(UpdateUserRoleRequest {
                    role: UserRole::Operator,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            update_user_role(
                State(state.clone()),
                Extension(operator.clone()),
                AuditContext::default(),
                Path(operator.user_id.clone()),
                Json(UpdateUserRoleRequest {
                    role: UserRole::User,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_user_profile(
                State(state.clone()),
                Extension(operator.clone()),
                AuditContext::default(),
                Path("550e8400-e29b-41d4-a716-446655440000".into()),
                Json(AdminUpdateUserRequest {
                    name: None,
                    phone: None,
                    address: None,
                    sex: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_user_profile(
                State(state),
                Extension(operator),
                AuditContext::default(),
                Path("550e8400-e29b-41d4-a716-446655440000".into()),
                Json(AdminUpdateUserRequest {
                    name: Some("   ".into()),
                    phone: None,
                    address: None,
                    sex: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );
    }
}
