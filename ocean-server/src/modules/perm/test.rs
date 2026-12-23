#[cfg(test)]
mod tests {
    use axum::{
        Extension, Json,
        body::Body,
        extract::{Path, State},
        http::{Method, Request, StatusCode, header::AUTHORIZATION},
    };
    use serde_json::Value;
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::{r#enum::UserRole, state::AppState},
        modules::{
            audit::service::AuditContext,
            auth::middleware::AuthUser,
            perm::{
                controller,
                dto::{
                    AssignPermissionRequest, GroupPermUpdateParameter, RemovePermGroupRequest,
                    UnassignPermissionRequest,
                },
                perm_data::PERMISSION_CATALOG,
                service::{
                    assign_permission, get_user_permissions, list_available_permissions,
                    merge_effective_permissions, normalize_optional_str, normalize_permissions,
                    remove_perm_group, unassign_permision, update_perm_group, validate_description,
                    validate_group_name,
                },
            },
        },
    };

    fn make_superadmin_actor() -> AuthUser {
        AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440010".into(),
            user_id: "550e8400-e29b-41d4-a716-446655440020".into(),
            role: Some(UserRole::Superadmin),
            permissions: vec![],
            must_change_password: false,
        }
    }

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
    fn normalizes_optional_strings_and_permissions() {
        assert_eq!(normalize_optional_str(None), None);
        assert_eq!(normalize_optional_str(Some("   ".into())), None);
        assert_eq!(
            normalize_optional_str(Some("  abc  ".into())),
            Some("abc".into())
        );

        let perms = normalize_permissions(vec![
            " posts:read ".into(),
            "".into(),
            "posts:create".into(),
            "posts:read".into(),
            "   ".into(),
        ]);
        assert_eq!(perms, vec!["posts:read", "posts:create"]);
    }

    #[test]
    fn merges_group_and_user_permissions_without_duplicates() {
        let merged = merge_effective_permissions(
            &["posts:read".into(), "posts:create".into()],
            &["posts:create".into(), "species:read".into()],
        );
        assert_eq!(merged, vec!["posts:read", "posts:create", "species:read"]);
    }

    #[test]
    fn validates_group_name_rules() {
        assert!(validate_group_name("   ".into()).is_err());
        assert!(validate_group_name("a".repeat(101)).is_err());
        assert!(validate_group_name("Editor@1".into()).is_err());
        assert!(validate_group_name("Editor_1".into()).is_err());
        assert!(validate_group_name("Editor-1".into()).is_err());
        assert!(validate_group_name("Editor\n1".into()).is_err());
        assert_eq!(
            validate_group_name("  Biên tập viên 01  ".into()).unwrap(),
            "Biên tập viên 01"
        );
    }

    #[test]
    fn validates_description_max_length() {
        assert_eq!(validate_description(None).unwrap(), None);
        assert_eq!(validate_description(Some("   ".into())).unwrap(), None);
        assert_eq!(
            validate_description(Some(format!("  {}  ", "a".repeat(300)))).unwrap(),
            Some("a".repeat(300))
        );
        assert!(validate_description(Some("a".repeat(301))).is_err());
    }

    #[test]
    fn dtos_handle_optional_and_default_fields() {
        let omitted: GroupPermUpdateParameter =
            serde_json::from_str(r#"{"group_name":"Editor"}"#).unwrap();
        assert!(omitted.permissions.is_none());

        let null_perms: GroupPermUpdateParameter =
            serde_json::from_str(r#"{"group_name":"Editor","permissions":null}"#).unwrap();
        assert!(null_perms.permissions.is_none());

        let empty_perms: GroupPermUpdateParameter =
            serde_json::from_str(r#"{"group_name":"Editor","permissions":[]}"#).unwrap();
        assert_eq!(empty_perms.permissions, Some(vec![]));

        let unassign: UnassignPermissionRequest =
            serde_json::from_str(r#"{"user_id":"user-1"}"#).unwrap();
        assert!(!unassign.remove_group);
        assert!(unassign.permissions.is_none());
    }

    #[tokio::test]
    async fn all_perm_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let endpoints = [
            (Method::GET, "/admin/perm/groups"),
            (Method::GET, "/admin/perm/user/550e8400-e29b-41d4-a716-446655440000"),
            (Method::GET, "/admin/perm/available"),
            (Method::POST, "/admin/perm/update-group"),
            (Method::POST, "/admin/perm/remove-group"),
            (Method::POST, "/admin/perm/assign"),
            (Method::POST, "/admin/perm/unassign"),
        ];

        for (method, path) in endpoints {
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

            let invalid_jwt = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method.clone())
                        .uri(path)
                        .header(AUTHORIZATION, "Bearer invalid.token")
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
    async fn handlers_enforce_validation_and_safe_not_found_messages() {
        let state = lazy_state();

        let bad_name_err = update_perm_group(
            State(state.clone()),
            AuditContext::default(),
            Json(GroupPermUpdateParameter {
                id: None,
                group_name: "Editor@!".into(),
                description: None,
                permissions: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(bad_name_err.0, StatusCode::BAD_REQUEST);

        let long_desc_err = update_perm_group(
            State(state.clone()),
            AuditContext::default(),
            Json(GroupPermUpdateParameter {
                id: None,
                group_name: "Editor".into(),
                description: Some("a".repeat(301)),
                permissions: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(long_desc_err.0, StatusCode::BAD_REQUEST);

        let remove_empty_err = remove_perm_group(
            State(state.clone()),
            AuditContext::default(),
            Json(RemovePermGroupRequest { id: "   ".into() }),
        )
        .await
        .unwrap_err();
        assert_eq!(remove_empty_err.0, StatusCode::NOT_FOUND);
        assert_eq!(remove_empty_err.1.0["message"], "Group not found");

        let get_empty_user_err = get_user_permissions(State(state.clone()), Path("   ".into()))
            .await
            .unwrap_err();
        assert_eq!(get_empty_user_err.0, StatusCode::NOT_FOUND);
        assert_eq!(get_empty_user_err.1.0["message"], "User not found");

        let superadmin = make_superadmin_actor();

        let assign_missing_payload = assign_permission(
            State(state.clone()),
            Extension(superadmin.clone()),
            AuditContext::default(),
            Json(AssignPermissionRequest {
                user_id: "550e8400-e29b-41d4-a716-446655440000".into(),
                group_id: None,
                permissions: Some(vec!["   ".into()]),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(assign_missing_payload.0, StatusCode::BAD_REQUEST);

        let unassign_missing_payload = unassign_permision(
            State(state),
            Extension(superadmin),
            AuditContext::default(),
            Json(UnassignPermissionRequest {
                user_id: "550e8400-e29b-41d4-a716-446655440000".into(),
                remove_group: false,
                permissions: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(unassign_missing_payload.0, StatusCode::BAD_REQUEST);

        let (catalog_status, Json(catalog_body)) = list_available_permissions().await.unwrap();
        assert_eq!(catalog_status, StatusCode::OK);
        assert_eq!(
            catalog_body["permissions"],
            serde_json::to_value(PERMISSION_CATALOG).unwrap()
        );
        let _: &Value = &catalog_body;
    }

    #[tokio::test]
    async fn permission_catalog_and_all_module_routers_are_consistent() {
        use std::collections::HashSet;
        use utoipa_axum::router::OpenApiRouter;
        use crate::modules::{audit, auth, documents, media, org, perm, posts, species, users};

        assert!(!PERMISSION_CATALOG.is_empty());
        let mut seen_codes = HashSet::new();
        for def in PERMISSION_CATALOG {
            let parts: Vec<&str> = def.code.split("::").collect();
            assert_eq!(parts.len(), 3, "invalid permission format: {}", def.code);
            assert!(
                parts.iter().all(|part| !part.is_empty()),
                "empty segment in permission: {}",
                def.code
            );
            assert_eq!(parts[0], def.group, "group mismatch for {}", def.code);
            assert!(!def.description.trim().is_empty());
            assert!(
                seen_codes.insert(def.code),
                "duplicate permission code: {}",
                def.code
            );
        }

        let state = lazy_state();
        let (router, openapi) = OpenApiRouter::new()
            .merge(audit::controller::router())
            .merge(auth::controller::router())
            .merge(documents::controller::router())
            .merge(media::controller::router())
            .merge(org::controller::router())
            .merge(perm::controller::router())
            .merge(posts::controller::router())
            .merge(species::controller::router())
            .merge(users::controller::router())
            .split_for_parts();

        let app: axum::Router<()> = router
            .with_state::<()>(state.clone())
            .layer(Extension(state));
        assert!(openapi.paths.paths.contains_key("/admin/documents/{id}"));
        assert!(openapi.paths.paths.contains_key("/admin/media/cloudinary-signature"));
        assert!(openapi.paths.paths.contains_key("/admin/users/{user_id}/role"));
        assert!(openapi.paths.paths.contains_key("/auth/admin/register"));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        for method in [Method::PUT, Method::DELETE] {
            let resp = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(method)
                        .uri(format!("/admin/documents/{sample_id}"))
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(resp.status(), StatusCode::UNAUTHORIZED);
        }
    }
}
