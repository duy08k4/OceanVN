#[cfg(test)]
mod tests {
    use std::time::{SystemTime, UNIX_EPOCH};

    use axum::{
        Extension, Json, Router,
        body::Body,
        extract::State,
        http::{
            Method, Request, StatusCode,
            header::{AUTHORIZATION, COOKIE, SET_COOKIE},
        },
        routing::get,
    };
    use axum_extra::extract::cookie::CookieJar;
    use jsonwebtoken::{EncodingKey, Header, encode};
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::{r#enum::AccountStatus, r#enum::UserRole, state::AppState},
        modules::auth::{
            controller,
            dto::{AdminRequestRegister, ChangePasswordRequest, UpdateMeRequest},
            middleware::{
                AccessTokenClaims, AuthUser, decode_access_token, permission_matches, require_auth,
                require_any_permissions, require_permissions, require_roles,
                resolve_effective_permissions,
            },
            service::{
                TokenParameter, admin_register, change_password, decode_token,
                ensure_account_active, generate_token, update_me, verify_token,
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

    fn make_user(role: Option<UserRole>, permissions: Vec<&str>) -> AuthUser {
        AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440000".to_string(),
            user_id: "550e8400-e29b-41d4-a716-446655440001".to_string(),
            role,
            permissions: permissions.into_iter().map(str::to_string).collect(),
        }
    }

    async fn ok_handler() -> StatusCode {
        StatusCode::OK
    }

    #[test]
    fn resolves_permissions_by_unioning_group_and_user() {
        let group_only = resolve_effective_permissions(
            vec![],
            vec!["species:read".into(), "species:create".into()],
        );
        assert_eq!(group_only, vec!["species:read", "species:create"]);

        let user_only =
            resolve_effective_permissions(vec!["species:delete".into()], vec![]);
        assert_eq!(user_only, vec!["species:delete"]);

        let union = resolve_effective_permissions(
            vec!["species:create".into(), "species:delete".into()],
            vec!["species:read".into(), "species:create".into()],
        );
        assert_eq!(
            union,
            vec!["species:read", "species:create", "species:delete"]
        );
    }

    #[test]
    fn matches_exact_and_wildcard_permissions() {
        assert!(permission_matches("*", "perm:update"));
        assert!(permission_matches("perm:update", "perm:update"));
        assert!(permission_matches("perm:*", "perm:update"));
        assert!(permission_matches("perm.*", "perm.update"));
        assert!(!permission_matches("perm:*", "permission:update"));
        assert!(!permission_matches("perm:read", "perm:update"));
    }

    #[test]
    fn decodes_only_access_tokens() {
        let secret = "test-secret";
        let exp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_secs()
            + 600;
        let key = EncodingKey::from_secret(secret.as_bytes()).unwrap();

        let access_jwt = encode(
            &Header::default(),
            &AccessTokenClaims {
                sub: "acc-123".into(),
                token_type: "access".into(),
                exp,
            },
            &key,
        )
        .unwrap();

        let refresh_jwt = encode(
            &Header::default(),
            &AccessTokenClaims {
                sub: "acc-123".into(),
                token_type: "refresh".into(),
                exp,
            },
            &key,
        )
        .unwrap();

        assert_eq!(
            decode_access_token(&access_jwt, secret).unwrap().sub,
            "acc-123"
        );
        assert!(decode_access_token(&refresh_jwt, secret).is_none());
    }

    #[tokio::test]
    async fn role_layer_checks_superadmin_and_allowed_roles() {
        let app = Router::new()
            .route("/operator-only", get(ok_handler))
            .route_layer(require_roles(&[UserRole::Operator]));

        let unauth = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/operator-only")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED);

        let mut req_user = Request::builder()
            .uri("/operator-only")
            .body(Body::empty())
            .unwrap();
        req_user
            .extensions_mut()
            .insert(make_user(Some(UserRole::User), vec![]));
        assert_eq!(
            app.clone().oneshot(req_user).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );

        let mut req_op = Request::builder()
            .uri("/operator-only")
            .body(Body::empty())
            .unwrap();
        req_op
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec![]));
        assert_eq!(
            app.clone().oneshot(req_op).await.unwrap().status(),
            StatusCode::OK
        );

        let mut req_super = Request::builder()
            .uri("/operator-only")
            .body(Body::empty())
            .unwrap();
        req_super
            .extensions_mut()
            .insert(make_user(Some(UserRole::Superadmin), vec![]));
        assert_eq!(
            app.oneshot(req_super).await.unwrap().status(),
            StatusCode::OK
        );
    }

    #[tokio::test]
    async fn permission_layers_enforce_all_and_any_modes() {
        let app = Router::new()
            .route(
                "/all",
                get(ok_handler).route_layer(require_permissions(&["perm:read", "perm:update"])),
            )
            .route(
                "/any",
                get(ok_handler)
                    .route_layer(require_any_permissions(&["perm:read", "perm:update"])),
            );

        let mut req_partial_all = Request::builder().uri("/all").body(Body::empty()).unwrap();
        req_partial_all
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec!["perm:read"]));
        assert_eq!(
            app.clone().oneshot(req_partial_all).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );

        let mut req_wildcard_all = Request::builder().uri("/all").body(Body::empty()).unwrap();
        req_wildcard_all
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec!["perm:*"]));
        assert_eq!(
            app.clone()
                .oneshot(req_wildcard_all)
                .await
                .unwrap()
                .status(),
            StatusCode::OK
        );

        let mut req_partial_any = Request::builder().uri("/any").body(Body::empty()).unwrap();
        req_partial_any
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec!["perm:update"]));
        assert_eq!(
            app.clone().oneshot(req_partial_any).await.unwrap().status(),
            StatusCode::OK
        );

        let mut req_none_any = Request::builder().uri("/any").body(Body::empty()).unwrap();
        req_none_any
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec!["species:read"]));
        assert_eq!(
            app.oneshot(req_none_any).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );
    }

    #[tokio::test]
    async fn auth_layer_requires_state_and_valid_bearer_header() {
        let app_no_state = Router::new()
            .route("/protected", get(ok_handler))
            .route_layer(require_auth());

        let missing_state_resp = app_no_state
            .oneshot(
                Request::builder()
                    .uri("/protected")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(
            missing_state_resp.status(),
            StatusCode::INTERNAL_SERVER_ERROR
        );

        let state = lazy_state();
        let app_with_state = Router::new()
            .route("/protected", get(ok_handler))
            .route_layer(require_auth())
            .layer(Extension(state));

        let missing_header_resp = app_with_state
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/protected")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(missing_header_resp.status(), StatusCode::UNAUTHORIZED);

        let invalid_token_resp = app_with_state
            .oneshot(
                Request::builder()
                    .uri("/protected")
                    .header(AUTHORIZATION, "Bearer invalid.jwt.token")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(invalid_token_resp.status(), StatusCode::UNAUTHORIZED);
    }

    #[test]
    fn generates_and_verifies_access_and_refresh_tokens_with_sid() {
        let secret = "jwt-secret-key";
        let tokens = generate_token(
            secret,
            TokenParameter {
                account_id: "acc-1",
                session_id: Some("sess-99"),
                require_access_token_secs: Some(900),
                require_refresh_token_secs: Some(3600),
            },
        )
        .unwrap();

        let access = tokens.access_token.unwrap();
        let refresh = tokens.refresh_token.unwrap();

        let access_claims = decode_token(&access, secret).unwrap();
        assert_eq!(access_claims.sub, "acc-1");
        assert_eq!(access_claims.token_type, "access");
        assert_eq!(access_claims.sid.as_deref(), Some("sess-99"));

        let refresh_claims = decode_token(&refresh, secret).unwrap();
        assert_eq!(refresh_claims.sub, "acc-1");
        assert_eq!(refresh_claims.token_type, "refresh");
        assert_eq!(refresh_claims.sid.as_deref(), Some("sess-99"));

        assert!(verify_token(&access, secret));
        assert!(!verify_token(&access, "wrong-secret"));
    }

    #[test]
    fn ensure_account_active_rejects_blocked_and_pending() {
        assert!(ensure_account_active(AccountStatus::Active).is_ok());

        let blocked = ensure_account_active(AccountStatus::Blocked).unwrap_err();
        assert_eq!(blocked.0, StatusCode::FORBIDDEN);

        let pending = ensure_account_active(AccountStatus::PendingVerification).unwrap_err();
        assert_eq!(pending.0, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn protected_auth_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let protected = [
            (Method::GET, "/auth/me"),
            (Method::PATCH, "/auth/me"),
            (Method::POST, "/auth/change-password"),
        ];

        for (method, path) in protected {
            let unauth = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method.clone())
                        .uri(path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED, "{method} {path}");
        }
    }

    #[tokio::test]
    async fn refresh_and_logout_handle_cookies_without_db_when_invalid_or_missing() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state.clone()));

        // Missing refresh cookie -> 401
        let missing = app
            .clone()
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/auth/admin/refresh")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(missing.status(), StatusCode::UNAUTHORIZED);

        // Access token placed in refresh_token cookie -> 401
        let access_only = generate_token(
            &state.jwt_secret,
            TokenParameter {
                account_id: "acc-1",
                session_id: Some("sess-1"),
                require_access_token_secs: Some(600),
                require_refresh_token_secs: None,
            },
        )
        .unwrap()
        .access_token
        .unwrap();

        let wrong_type = app
            .clone()
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/auth/admin/refresh")
                    .header(COOKIE, format!("refresh_token={access_only}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(wrong_type.status(), StatusCode::UNAUTHORIZED);

        // Refresh token missing sid -> 401
        let refresh_no_sid = generate_token(
            &state.jwt_secret,
            TokenParameter {
                account_id: "acc-1",
                session_id: None,
                require_access_token_secs: None,
                require_refresh_token_secs: Some(600),
            },
        )
        .unwrap()
        .refresh_token
        .unwrap();

        let no_sid_resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/auth/admin/refresh")
                    .header(COOKIE, format!("refresh_token={refresh_no_sid}"))
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(no_sid_resp.status(), StatusCode::UNAUTHORIZED);

        // Logout without cookie -> 200 and clears refresh_token cookie
        let logout_resp = app
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/auth/logout")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(logout_resp.status(), StatusCode::OK);
        let set_cookie = logout_resp
            .headers()
            .get(SET_COOKIE)
            .unwrap()
            .to_str()
            .unwrap();
        assert!(set_cookie.contains("refresh_token="));
        assert!(set_cookie.contains("Max-Age=0"));
    }

    #[tokio::test]
    async fn auth_handlers_validate_inputs_before_db() {
        let state = lazy_state();
        let user = make_user(Some(UserRole::User), vec![]);

        let empty_name = admin_register(
            State(state.clone()),
            Json(AdminRequestRegister {
                name: "   ".into(),
                email: "a@b.com".into(),
                phone: None,
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(empty_name.0, StatusCode::BAD_REQUEST);

        let empty_email = admin_register(
            State(state.clone()),
            Json(AdminRequestRegister {
                name: "Tester".into(),
                email: "   ".into(),
                phone: None,
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(empty_email.0, StatusCode::BAD_REQUEST);

        let empty_profile_name = update_me(
            State(state.clone()),
            Extension(user.clone()),
            Json(UpdateMeRequest {
                name: Some("   ".into()),
                phone: None,
                address: None,
                sex: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(empty_profile_name.0, StatusCode::BAD_REQUEST);

        let weak_change_pw = change_password(
            State(state.clone()),
            Extension(user.clone()),
            CookieJar::new(),
            Json(ChangePasswordRequest {
                current_password: "OldPassword1!".into(),
                new_password: "weak".into(),
                confirm_password: "weak".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(weak_change_pw.0, StatusCode::BAD_REQUEST);

        let same_change_pw = change_password(
            State(state),
            Extension(user),
            CookieJar::new(),
            Json(ChangePasswordRequest {
                current_password: "Password1!".into(),
                new_password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(same_change_pw.0, StatusCode::BAD_REQUEST);
    }
}
