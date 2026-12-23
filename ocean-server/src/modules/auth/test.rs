#[cfg(test)]
mod tests {
    use std::time::{SystemTime, UNIX_EPOCH};

    use axum::{
        Extension, Json, Router,
        body::Body,
        extract::State,
        http::{
            Method, Request, StatusCode,
            header::{AUTHORIZATION, COOKIE, ORIGIN, SET_COOKIE},
        },
        routing::get,
    };
    use axum_extra::extract::cookie::CookieJar;
    use jsonwebtoken::{EncodingKey, Header, encode};
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::{
            r#enum::{AccountStatus, AuthTokenPurpose, UserRole},
            state::AppState,
        },
        modules::{
            audit::service::AuditContext,
            auth::{
                controller,
            dto::{
                AdminRequestRegister, ChangePasswordRequest, EmailActionRequest,
                ResetPasswordRequest, UpdateMeRequest, VerifyEmailRequest,
            },
            middleware::{
                AccessTokenClaims, AuthUser, decode_access_token, permission_matches, require_auth,
                require_any_permissions, require_permissions, require_roles,
                resolve_effective_permissions, verify_cookie_origin_with_env,
            },
            service::{
                TokenParameter, admin_register, change_password, decode_token,
                ensure_account_active, forgot_password, generate_otp_code, generate_token,
                hash_verification_otp, normalize_and_validate_email, resend_verification,
                reset_password, sha256_hex, update_me, validate_otp_code, verify_email,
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

    fn make_user(role: Option<UserRole>, permissions: Vec<&str>) -> AuthUser {
        AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440000".to_string(),
            user_id: "550e8400-e29b-41d4-a716-446655440001".to_string(),
            role,
            permissions: permissions.into_iter().map(str::to_string).collect(),
            must_change_password: false,
        }
    }

    fn make_pending_pw_user(role: Option<UserRole>, permissions: Vec<&str>) -> AuthUser {
        AuthUser {
            must_change_password: true,
            ..make_user(role, permissions)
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

        let superadmin_app = Router::new()
            .route("/superadmin-only", get(ok_handler))
            .route_layer(require_roles(&[UserRole::Superadmin]));

        let mut op_denied = Request::builder()
            .uri("/superadmin-only")
            .body(Body::empty())
            .unwrap();
        op_denied
            .extensions_mut()
            .insert(make_user(Some(UserRole::Operator), vec!["*"]));
        assert_eq!(
            superadmin_app.clone().oneshot(op_denied).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );

        let mut super_ok = Request::builder()
            .uri("/superadmin-only")
            .body(Body::empty())
            .unwrap();
        super_ok
            .extensions_mut()
            .insert(make_user(Some(UserRole::Superadmin), vec![]));
        assert_eq!(
            superadmin_app.clone().oneshot(super_ok).await.unwrap().status(),
            StatusCode::OK
        );

        let mut must_change_pw_denied = Request::builder()
            .uri("/superadmin-only")
            .body(Body::empty())
            .unwrap();
        must_change_pw_denied
            .extensions_mut()
            .insert(make_pending_pw_user(Some(UserRole::Superadmin), vec!["*"]));
        assert_eq!(
            superadmin_app
                .clone()
                .oneshot(must_change_pw_denied)
                .await
                .unwrap()
                .status(),
            StatusCode::FORBIDDEN
        );

        let admin_portal_app = Router::new()
            .route("/portal", get(ok_handler))
            .route_layer(require_roles(UserRole::ADMIN_PORTAL_ROLES));
        for allowed in [
            UserRole::LeadDeveloper,
            UserRole::Superadmin,
            UserRole::Developer,
            UserRole::Operator,
            UserRole::Member,
        ] {
            let mut req = Request::builder()
                .uri("/portal")
                .body(Body::empty())
                .unwrap();
            req.extensions_mut().insert(make_user(Some(allowed), vec![]));
            assert_eq!(
                admin_portal_app.clone().oneshot(req).await.unwrap().status(),
                StatusCode::OK,
                "portal should allow {allowed:?}"
            );
        }
        let mut req_public_user = Request::builder()
            .uri("/portal")
            .body(Body::empty())
            .unwrap();
        req_public_user
            .extensions_mut()
            .insert(make_user(Some(UserRole::User), vec!["*"]));
        assert_eq!(
            admin_portal_app
                .oneshot(req_public_user)
                .await
                .unwrap()
                .status(),
            StatusCode::FORBIDDEN
        );

        let top_admin_app = Router::new()
            .route("/top-admin", get(ok_handler))
            .route_layer(require_roles(UserRole::TOP_ADMIN_ROLES));
        for allowed in [UserRole::LeadDeveloper, UserRole::Superadmin] {
            let mut req = Request::builder()
                .uri("/top-admin")
                .body(Body::empty())
                .unwrap();
            req.extensions_mut().insert(make_user(Some(allowed), vec![]));
            assert_eq!(
                top_admin_app.clone().oneshot(req).await.unwrap().status(),
                StatusCode::OK,
                "top admin should allow {allowed:?}"
            );
        }
        for denied in [UserRole::Developer, UserRole::Operator, UserRole::Member] {
            let mut req = Request::builder()
                .uri("/top-admin")
                .body(Body::empty())
                .unwrap();
            req.extensions_mut().insert(make_user(Some(denied), vec!["*"]));
            assert_eq!(
                top_admin_app.clone().oneshot(req).await.unwrap().status(),
                StatusCode::FORBIDDEN,
                "top admin should deny {denied:?}"
            );
        }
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
            app.clone().oneshot(req_none_any).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );

        let mut req_must_change_pw = Request::builder().uri("/any").body(Body::empty()).unwrap();
        req_must_change_pw
            .extensions_mut()
            .insert(make_pending_pw_user(Some(UserRole::Operator), vec!["*"]));
        assert_eq!(
            app.oneshot(req_must_change_pw).await.unwrap().status(),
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

        assert!(decode_token(&access, "wrong-secret").is_none());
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
            (Method::POST, "/auth/admin/register"),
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
        let set_cookies: Vec<String> = logout_resp
            .headers()
            .get_all(SET_COOKIE)
            .iter()
            .map(|h| h.to_str().unwrap().to_string())
            .collect();
        assert!(set_cookies
            .iter()
            .any(|c| c.contains("refresh_token=") && c.contains("Max-Age=0")));
        assert!(set_cookies
            .iter()
            .any(|c| c.contains("access_token=") && c.contains("Max-Age=0")));
    }

    #[tokio::test]
    async fn auth_middleware_accepts_access_cookie_and_enforces_csrf_origin() {
        let state = lazy_state();
        let app = Router::new()
            .route("/protected", get(ok_handler).post(ok_handler))
            .route_layer(require_auth())
            .layer(Extension(state.clone()));

        let tokens = generate_token(
            &state.jwt_secret,
            TokenParameter {
                account_id: "550e8400-e29b-41d4-a716-446655440000",
                session_id: Some("sess-1"),
                require_access_token_secs: Some(600),
                require_refresh_token_secs: None,
            },
        )
        .unwrap();
        let access = tokens.access_token.unwrap();

        // Invalid token inside access_token cookie still reaches decode check -> 401
        let bad_cookie_resp = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri("/protected")
                    .header(COOKIE, "access_token=bad.jwt.token")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(bad_cookie_resp.status(), StatusCode::UNAUTHORIZED);

        // Origin verification helper checks allowed FE origins for cookie CSRF defense
        let mut allowed_headers = axum::http::HeaderMap::new();
        allowed_headers.insert(ORIGIN, "https://app.example.test".parse().unwrap());
        assert!(verify_cookie_origin_with_env(
            &allowed_headers,
            Some("http://localhost:3000"),
            Some("https://app.example.test"),
            None,
        ));

        let mut evil_headers = axum::http::HeaderMap::new();
        evil_headers.insert(ORIGIN, "https://evil.example".parse().unwrap());
        assert!(!verify_cookie_origin_with_env(
            &evil_headers,
            Some("http://localhost:3000"),
            Some("https://app.example.test"),
            None,
        ));

        let mut null_headers = axum::http::HeaderMap::new();
        null_headers.insert(ORIGIN, "null".parse().unwrap());
        assert!(!verify_cookie_origin_with_env(
            &null_headers,
            Some("http://localhost:3000"),
            Some("https://app.example.test"),
            None,
        ));

        // Cross-origin POST using access_token cookie without allowed origin -> 403 Forbidden
        let csrf_resp = app
            .oneshot(
                Request::builder()
                    .method(Method::POST)
                    .uri("/protected")
                    .header(COOKIE, format!("access_token={access}"))
                    .header(ORIGIN, "https://evil.example")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(csrf_resp.status(), StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn auth_handlers_validate_inputs_before_db() {
        let state = lazy_state();
        let user = make_user(Some(UserRole::User), vec![]);

        let superadmin_actor = make_user(Some(UserRole::Superadmin), vec![]);
        let lead_dev_actor = make_user(Some(UserRole::LeadDeveloper), vec![]);

        let empty_name = admin_register(
            State(state.clone()),
            Extension(superadmin_actor.clone()),
            AuditContext::default(),
            Json(AdminRequestRegister {
                name: "   ".into(),
                email: "a@b.com".into(),
                phone: None,
                role: None,
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(empty_name.0, StatusCode::BAD_REQUEST);
        assert_eq!(empty_name.1.0["message"], "Name is required");

        let superadmin_role_rejected = admin_register(
            State(state.clone()),
            Extension(superadmin_actor.clone()),
            AuditContext::default(),
            Json(AdminRequestRegister {
                name: "Tester".into(),
                email: "a@b.com".into(),
                phone: None,
                role: Some(UserRole::Superadmin),
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(superadmin_role_rejected.0, StatusCode::BAD_REQUEST);
        assert_eq!(
            superadmin_role_rejected.1.0["message"],
            "Cannot assign superadmin role during registration"
        );

        let lead_dev_role_rejected = admin_register(
            State(state.clone()),
            Extension(lead_dev_actor.clone()),
            AuditContext::default(),
            Json(AdminRequestRegister {
                name: "Tester".into(),
                email: "a@b.com".into(),
                phone: None,
                role: Some(UserRole::LeadDeveloper),
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(lead_dev_role_rejected.0, StatusCode::BAD_REQUEST);
        assert_eq!(
            lead_dev_role_rejected.1.0["message"],
            "Cannot assign lead_developer role during registration"
        );

        // LeadDeveloper is permitted to create a Superadmin (so validation continues to name check).
        let lead_creating_superadmin = admin_register(
            State(state.clone()),
            Extension(lead_dev_actor),
            AuditContext::default(),
            Json(AdminRequestRegister {
                name: "   ".into(),
                email: "a@b.com".into(),
                phone: None,
                role: Some(UserRole::Superadmin),
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(lead_creating_superadmin.0, StatusCode::BAD_REQUEST);
        assert_eq!(lead_creating_superadmin.1.0["message"], "Name is required");

        let empty_email = admin_register(
            State(state.clone()),
            Extension(superadmin_actor),
            AuditContext::default(),
            Json(AdminRequestRegister {
                name: "Tester".into(),
                email: "   ".into(),
                phone: None,
                role: None,
                password: "Password1!".into(),
                confirm_password: "Password1!".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(empty_email.0, StatusCode::BAD_REQUEST);

        let update_me_blocked_until_pw_changed = update_me(
            State(state.clone()),
            Extension(make_pending_pw_user(Some(UserRole::Operator), vec![])),
            AuditContext::default(),
            Json(UpdateMeRequest {
                name: Some("Valid Name".into()),
                phone: None,
                address: None,
                sex: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(update_me_blocked_until_pw_changed.0, StatusCode::FORBIDDEN);

        let empty_profile_name = update_me(
            State(state.clone()),
            Extension(user.clone()),
            AuditContext::default(),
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
            AuditContext::default(),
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
            AuditContext::default(),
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

    #[test]
    fn generates_unique_jtis_and_hashes_for_refresh_tokens() {
        let secret = "jwt-secret-key";
        let first = generate_token(
            secret,
            TokenParameter {
                account_id: "acc-1",
                session_id: Some("sess-1"),
                require_access_token_secs: None,
                require_refresh_token_secs: Some(3600),
            },
        )
        .unwrap()
        .refresh_token
        .unwrap();

        let second = generate_token(
            secret,
            TokenParameter {
                account_id: "acc-1",
                session_id: Some("sess-1"),
                require_access_token_secs: None,
                require_refresh_token_secs: Some(3600),
            },
        )
        .unwrap()
        .refresh_token
        .unwrap();

        assert_ne!(first, second);
        let first_claims = decode_token(&first, secret).unwrap();
        let second_claims = decode_token(&second, secret).unwrap();
        assert!(first_claims.jti.is_some());
        assert_ne!(first_claims.jti, second_claims.jti);

        let h1 = sha256_hex(&first);
        let h2 = sha256_hex(&second);
        assert_eq!(h1.len(), 64);
        assert_ne!(h1, h2);
    }

    #[test]
    fn validates_emails_otps_and_domain_separated_hashes() {
        assert_eq!(
            normalize_and_validate_email("  User@Example.COM ").unwrap(),
            "user@example.com"
        );
        for bad_email in ["", "   ", "no-at.com", "a@.com", "a@b", "a b@c.com"] {
            assert_eq!(
                normalize_and_validate_email(bad_email).unwrap_err().0,
                StatusCode::BAD_REQUEST,
                "expected 400 for {bad_email}"
            );
        }

        assert_eq!(validate_otp_code(" 012345 ").unwrap(), "012345");
        for bad_otp in ["", "12345", "1234567", "12ab56"] {
            assert_eq!(
                validate_otp_code(bad_otp).unwrap_err().0,
                StatusCode::BAD_REQUEST,
                "expected 400 for {bad_otp}"
            );
        }

        let generated_otp = generate_otp_code();
        assert_eq!(generated_otp.len(), 6);
        assert!(generated_otp.bytes().all(|b| b.is_ascii_digit()));

        let h_verify_a = hash_verification_otp(
            "secret",
            "acc-1",
            AuthTokenPurpose::EmailVerification,
            "a@b.com",
            "123456",
        );
        let h_verify_b = hash_verification_otp(
            "secret",
            "acc-2",
            AuthTokenPurpose::EmailVerification,
            "a@b.com",
            "123456",
        );
        let h_reset_a = hash_verification_otp(
            "secret",
            "acc-1",
            AuthTokenPurpose::PasswordReset,
            "a@b.com",
            "123456",
        );
        assert_eq!(h_verify_a.len(), 64);
        assert_ne!(h_verify_a, h_verify_b);
        assert_ne!(h_verify_a, h_reset_a);
    }

    #[tokio::test]
    async fn verification_and_reset_handlers_validate_inputs_before_db() {
        let state = lazy_state();

        assert_eq!(
            verify_email(
                State(state.clone()),
                AuditContext::default(),
                Json(VerifyEmailRequest {
                    email: "invalid-email".into(),
                    otp: "123456".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            verify_email(
                State(state.clone()),
                AuditContext::default(),
                Json(VerifyEmailRequest {
                    email: "user@example.com".into(),
                    otp: "12ab".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            resend_verification(
                State(state.clone()),
                Json(EmailActionRequest {
                    email: "   ".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            forgot_password(
                State(state.clone()),
                Json(EmailActionRequest {
                    email: "invalid".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            reset_password(
                State(state.clone()),
                AuditContext::default(),
                CookieJar::new(),
                Json(ResetPasswordRequest {
                    email: "user@example.com".into(),
                    otp: "123456".into(),
                    new_password: "weak".into(),
                    confirm_password: "weak".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            reset_password(
                State(state.clone()),
                AuditContext::default(),
                CookieJar::new(),
                Json(ResetPasswordRequest {
                    email: "user@example.com".into(),
                    otp: "123456".into(),
                    new_password: "Password1!".into(),
                    confirm_password: "Different1!".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        for (uri, payload) in [
            ("/auth/verify-email", r#"{"email":"bad","otp":"123456"}"#),
            ("/auth/resend-verification", r#"{"email":"bad"}"#),
            ("/auth/forgot-password", r#"{"email":"bad"}"#),
            (
                "/auth/reset-password",
                r#"{"email":"user@example.com","otp":"bad","new_password":"Password1!","confirm_password":"Password1!"}"#,
            ),
        ] {
            let resp = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::POST)
                        .uri(uri)
                        .header("content-type", "application/json")
                        .body(Body::from(payload))
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(resp.status(), StatusCode::BAD_REQUEST, "{uri}");
        }
    }
}
