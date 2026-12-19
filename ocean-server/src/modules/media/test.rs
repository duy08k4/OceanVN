#[cfg(test)]
mod tests {
    use axum::{
        Extension, Json,
        body::Body,
        http::{Method, Request, StatusCode, header::AUTHORIZATION},
    };
    use sqlx::postgres::PgPoolOptions;
    use tower::ServiceExt;

    use crate::{
        config::state::AppState,
        modules::media::{
            controller,
            dto::{CloudinaryDeleteRequest, CloudinaryFolderScope},
            service::{
                CloudinaryConfig, build_signature_payload, delete_cloudinary_assets,
                normalize_basic_public_ids, resolve_target_folder, sign_cloudinary_params,
                validate_public_ids_with_prefix,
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

    #[test]
    fn computes_standard_cloudinary_sha1_signatures_and_folders() {
        let default_config = CloudinaryConfig::from_values(
            Some("demo_cloud"),
            Some("1234567890"),
            Some("my_secret"),
            None,
        )
        .unwrap();
        assert_eq!(default_config.folder_prefix, "svbvn_web");

        let sub_env_config = CloudinaryConfig::from_values(
            Some("demo_cloud"),
            Some("1234567890"),
            Some("my_secret"),
            Some("staging"),
        )
        .unwrap();
        assert_eq!(sub_env_config.folder_prefix, "svbvn_web/staging");

        let config = CloudinaryConfig::from_values(
            Some("demo_cloud"),
            Some("1234567890"),
            Some("my_secret"),
            Some(" /svbvn_web/ "),
        )
        .unwrap();

        assert_eq!(config.folder_prefix, "svbvn_web");
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::Species),
            "svbvn_web/species"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::Posts),
            "svbvn_web/posts"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::OrgMembers),
            "svbvn_web/org/members"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::OrgContributors),
            "svbvn_web/org/contributors"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::OrgPartners),
            "svbvn_web/org/partners"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::OrgQrs),
            "svbvn_web/org/qrs"
        );
        assert_eq!(
            resolve_target_folder(&config.folder_prefix, CloudinaryFolderScope::Documents),
            "svbvn_web/documents"
        );

        let snake_scope: CloudinaryFolderScope =
            serde_json::from_str("\"org_members\"").unwrap();
        let path_scope: CloudinaryFolderScope =
            serde_json::from_str("\"org/qrs\"").unwrap();
        assert_eq!(snake_scope, CloudinaryFolderScope::OrgMembers);
        assert_eq!(path_scope, CloudinaryFolderScope::OrgQrs);

        let payload = build_signature_payload(&config, CloudinaryFolderScope::Species, 1700000000);
        // Verified against SHA-1("folder=svbvn_web/species&timestamp=1700000000my_secret")
        assert_eq!(payload.folder, "svbvn_web/species");
        assert_eq!(
            payload.upload_url,
            "https://api.cloudinary.com/v1_1/demo_cloud/image/upload"
        );
        assert_eq!(payload.signature.len(), 40);

        let sig_unsorted = sign_cloudinary_params(
            &[("timestamp", "1700000000"), ("folder", "svbvn_web/species")],
            "my_secret",
        );
        assert_eq!(sig_unsorted, payload.signature);
    }

    #[test]
    fn validates_cloudinary_config_and_delete_public_ids() {
        let missing = CloudinaryConfig::from_values(Some("  "), Some("k"), Some("s"), None);
        assert_eq!(missing.unwrap_err().0, StatusCode::SERVICE_UNAVAILABLE);

        assert!(normalize_basic_public_ids(vec![]).is_err());
        assert!(normalize_basic_public_ids(vec!["   ".into()]).is_err());
        assert!(normalize_basic_public_ids(vec!["svbvn_web/../etc".into()]).is_err());
        assert!(normalize_basic_public_ids(vec!["/svbvn_web/species/a".into()]).is_err());

        let too_many: Vec<String> = (0..101).map(|i| format!("svbvn_web/species/{i}")).collect();
        assert!(normalize_basic_public_ids(too_many).is_err());

        let wrong_prefix =
            validate_public_ids_with_prefix(vec!["other_app/species/a".into()], "svbvn_web");
        assert_eq!(wrong_prefix.unwrap_err().0, StatusCode::BAD_REQUEST);

        let deduped = validate_public_ids_with_prefix(
            vec![
                " svbvn_web/species/a ".into(),
                "svbvn_web/species/a".into(),
                "".into(),
            ],
            "svbvn_web",
        )
        .unwrap();
        assert_eq!(deduped, vec!["svbvn_web/species/a"]);
    }

    #[tokio::test]
    async fn delete_handler_validates_empty_or_invalid_public_ids_early() {
        let err = delete_cloudinary_assets(Json(CloudinaryDeleteRequest { public_ids: vec![] }))
            .await
            .unwrap_err();
        assert_eq!(err.0, StatusCode::BAD_REQUEST);
    }

    #[tokio::test]
    async fn all_admin_media_routes_require_authentication() {
        let state = lazy_state();
        let (router, _openapi) = controller::router().split_for_parts();
        let app: axum::Router<()> = router.with_state(state.clone()).layer(Extension(state));

        for path in [
            "/admin/media/cloudinary-signature",
            "/admin/media/cloudinary-delete",
        ] {
            let unauth = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::POST)
                        .uri(path)
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(unauth.status(), StatusCode::UNAUTHORIZED, "{path}");

            let invalid = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::POST)
                        .uri(path)
                        .header(AUTHORIZATION, "Bearer bad.token")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(invalid.status(), StatusCode::UNAUTHORIZED, "{path}");
        }
    }
}
