#[cfg(test)]
mod tests {
    use axum::{
        Extension,
        body::Body,
        extract::{FromRequestParts, Path, Query, State},
        http::{
            Method, Request, StatusCode,
            header::{AUTHORIZATION, USER_AGENT},
        },
    };
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::{r#enum::UserRole, state::AppState},
        modules::{
            audit::{
                controller,
                dto::{AuditLogListQuery, AuditSortOrder},
                service::{
                    AuditContext, get_audit_log_detail, is_valid_uuid_syntax, list_audit_logs,
                    parse_ip_candidate,
                },
            },
            auth::middleware::AuthUser,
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

    #[test]
    fn parses_valid_and_malformed_client_ips_and_uuids() {
        assert_eq!(parse_ip_candidate("203.0.113.10").as_deref(), Some("203.0.113.10"));
        assert_eq!(
            parse_ip_candidate("203.0.113.10:51234").as_deref(),
            Some("203.0.113.10")
        );
        assert_eq!(parse_ip_candidate("::1").as_deref(), Some("::1"));
        assert_eq!(
            parse_ip_candidate("[2001:db8::1]:443").as_deref(),
            Some("2001:db8::1")
        );
        assert_eq!(parse_ip_candidate("unknown"), None);
        assert_eq!(parse_ip_candidate("  "), None);
        assert_eq!(parse_ip_candidate("999.999.999.999"), None);

        assert!(is_valid_uuid_syntax("550e8400-e29b-41d4-a716-446655440000"));
        assert!(is_valid_uuid_syntax("550e8400e29b41d4a716446655440000"));
        assert!(!is_valid_uuid_syntax("not-a-uuid"));
        assert!(!is_valid_uuid_syntax(""));
        assert_eq!(AuditSortOrder::Desc.as_str(), "desc");
        assert_eq!(AuditSortOrder::Asc.as_str(), "asc");
    }

    #[tokio::test]
    async fn extracts_audit_context_from_request_parts() {
        let mut req = Request::builder()
            .uri("/admin/posts")
            .header("x-forwarded-for", "203.0.113.42, 10.0.0.1")
            .header(USER_AGENT, "  OceanVN-Admin/1.0  ")
            .body(Body::empty())
            .unwrap();
        req.extensions_mut().insert(AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440001".into(),
            user_id: "550e8400-e29b-41d4-a716-446655440002".into(),
            role: Some(UserRole::Operator),
            permissions: vec![],
            must_change_password: false,
        });

        let (mut parts, _) = req.into_parts();
        let ctx = AuditContext::from_request_parts(&mut parts, &()).await.unwrap();
        assert_eq!(
            ctx.account_id.as_deref(),
            Some("550e8400-e29b-41d4-a716-446655440001")
        );
        assert_eq!(
            ctx.user_id.as_deref(),
            Some("550e8400-e29b-41d4-a716-446655440002")
        );
        assert_eq!(ctx.ip_address.as_deref(), Some("203.0.113.42"));
        assert_eq!(ctx.user_agent.as_deref(), Some("OceanVN-Admin/1.0"));

        let fallback_req = Request::builder()
            .uri("/auth/admin/register")
            .header("x-real-ip", "[2001:db8::9]:8443")
            .body(Body::empty())
            .unwrap();
        let (mut parts, _) = fallback_req.into_parts();
        let anon_ctx = AuditContext::from_request_parts(&mut parts, &()).await.unwrap();
        assert_eq!(anon_ctx.account_id, None);
        assert_eq!(anon_ctx.ip_address.as_deref(), Some("2001:db8::9"));

        let actor_ctx = anon_ctx.with_actor(Some("acc-1".into()), Some("usr-1".into()));
        assert_eq!(actor_ctx.account_id.as_deref(), Some("acc-1"));
        assert_eq!(actor_ctx.user_id.as_deref(), Some("usr-1"));
        assert_eq!(actor_ctx.ip_address.as_deref(), Some("2001:db8::9"));
    }

    #[tokio::test]
    async fn all_admin_audit_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        for path in [
            "/admin/audit-logs".to_string(),
            "/admin/audit-logs/filters".to_string(),
            format!("/admin/audit-logs/{sample_id}"),
        ] {
            let unauth = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::GET)
                        .uri(&path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED, "{path}");

            let bad_jwt = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::GET)
                        .uri(&path)
                        .header(AUTHORIZATION, "Bearer bad.jwt")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(bad_jwt.status(), StatusCode::UNAUTHORIZED, "{path}");
        }
    }

    #[tokio::test]
    async fn handlers_enforce_validation_and_empty_ids_before_db() {
        let state = lazy_state();

        let bad_user_id = list_audit_logs(
            State(state.clone()),
            Query(AuditLogListQuery {
                page: None,
                limit: None,
                action: None,
                target_table: None,
                target_id: None,
                user_id: Some("bad-uuid".into()),
                account_id: None,
                search: None,
                from: None,
                to: None,
                sort: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(bad_user_id.0, StatusCode::BAD_REQUEST);

        let bad_from = list_audit_logs(
            State(state.clone()),
            Query(AuditLogListQuery {
                page: None,
                limit: None,
                action: None,
                target_table: None,
                target_id: None,
                user_id: None,
                account_id: None,
                search: None,
                from: Some("2026-02-30".into()),
                to: None,
                sort: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(bad_from.0, StatusCode::BAD_REQUEST);

        assert_eq!(
            get_audit_log_detail(State(state), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );
    }
}
