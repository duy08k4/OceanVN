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
        config::{r#enum::{PostType, UserRole}, state::AppState},
        modules::{
            audit::service::AuditContext,
            auth::middleware::AuthUser,
            posts::{
                controller,
                dto::{
                    AdminPostTypeFilter, PostAssetInput, PostPublishStatus, PostSortOrder,
                    PostTimeRange, PostTypeFilter, PostUpsertRequest,
                },
                service::{
                    AdminPostListBaseRow, PostAssetCountRow, PostCoverAssetRow,
                    PublicPostListBaseRow, assemble_admin_post_list, assemble_public_post_list,
                    create_post, delete_post, get_admin_post_detail, get_post_detail,
                    normalize_optional, update_post, validate_optional_http_url,
                    validate_post_assets, validate_post_input,
                },
            },
        },
        utils::datetime_validation::parse_optional_timestamp,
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

    fn dummy_auth_user() -> AuthUser {
        AuthUser {
            account_id: "550e8400-e29b-41d4-a716-446655440001".into(),
            user_id: "550e8400-e29b-41d4-a716-446655440002".into(),
            role: Some(UserRole::Operator),
            permissions: vec![],
            must_change_password: false,
        }
    }

    fn base_post_request() -> PostUpsertRequest {
        PostUpsertRequest {
            title: "  Khảo sát đa dạng sinh học vịnh Nha Trang  ".into(),
            description: Some("  Mô tả ngắn gọn  ".into()),
            content: Some("  Nội dung chi tiết bài viết  ".into()),
            post_type: PostType::Activity,
            is_external: false,
            published_at: Some("2026-12-18T08:30:00+07:00".into()),
            source_published_at: None,
            source_url: None,
            source_author: None,
            assets: None,
        }
    }

    #[test]
    fn validates_post_inputs_and_cross_field_rules() {
        assert_eq!(normalize_optional(None), None);
        assert_eq!(normalize_optional(Some("   ".into())), None);

        let mut empty_title = base_post_request();
        empty_title.title = "   ".into();
        assert_eq!(
            validate_post_input(empty_title).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let mut missing_internal_content = base_post_request();
        missing_internal_content.content = Some("   ".into());
        assert_eq!(
            validate_post_input(missing_internal_content).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let mut external_missing_url = base_post_request();
        external_missing_url.is_external = true;
        external_missing_url.content = None;
        external_missing_url.source_url = None;
        assert_eq!(
            validate_post_input(external_missing_url).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let mut external_bad_url = base_post_request();
        external_bad_url.is_external = true;
        external_bad_url.content = None;
        external_bad_url.source_url = Some("ftp://invalid.org/post".into());
        assert_eq!(
            validate_post_input(external_bad_url).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let mut external_valid = base_post_request();
        external_valid.is_external = true;
        external_valid.content = None;
        external_valid.source_url = Some(" https://obis.org/dataset/123 ".into());
        external_valid.source_author = Some("  OBIS Team  ".into());
        external_valid.source_published_at = Some("2026-12-10".into());
        let parsed_ext = validate_post_input(external_valid).unwrap();
        assert!(parsed_ext.is_external);
        assert_eq!(parsed_ext.content, None);
        assert_eq!(
            parsed_ext.source_url.as_deref(),
            Some("https://obis.org/dataset/123")
        );
        assert_eq!(parsed_ext.source_author.as_deref(), Some("OBIS Team"));
        assert_eq!(
            parsed_ext.source_published_at.as_deref(),
            Some("2026-12-10T00:00:00Z")
        );

        let mut draft_clears_published_at = base_post_request();
        draft_clears_published_at.post_type = PostType::Draft;
        draft_clears_published_at.content = None;
        draft_clears_published_at.published_at = Some("2026-12-18T08:30:00+07:00".into());
        let parsed_draft = validate_post_input(draft_clears_published_at).unwrap();
        assert_eq!(parsed_draft.post_type, PostType::Draft);
        assert_eq!(parsed_draft.published_at, None);
    }

    #[test]
    fn validates_timestamps_urls_and_asset_primary_flags() {
        assert_eq!(
            parse_optional_timestamp(Some(" 2026-12-18 ".into()), "Published")
                .unwrap()
                .as_deref(),
            Some("2026-12-18T00:00:00Z")
        );
        assert_eq!(
            parse_optional_timestamp(
                Some("2026-12-18T08:30:00.125+07:00".into()),
                "Published"
            )
            .unwrap()
            .as_deref(),
            Some("2026-12-18T08:30:00.125+07:00")
        );
        for invalid in [
            "2026-02-29",
            "2026-13-01",
            "2026-12-18T25:00:00Z",
            "2026-12-18T08:30:00",
            "not-a-date",
        ] {
            assert_eq!(
                parse_optional_timestamp(Some(invalid.into()), "Published")
                    .unwrap_err()
                    .0,
                StatusCode::BAD_REQUEST,
                "expected 400 for timestamp {invalid}"
            );
        }

        assert_eq!(
            validate_optional_http_url(Some("https://".into()), "Source URL")
                .unwrap_err()
                .0,
            StatusCode::BAD_REQUEST
        );
        assert_eq!(
            validate_optional_http_url(Some("https://example.com/a b".into()), "Source URL")
                .unwrap_err()
                .0,
            StatusCode::BAD_REQUEST
        );
        assert_eq!(
            validate_optional_http_url(Some("http://localhost:3000/news".into()), "Source URL")
                .unwrap()
                .as_deref(),
            Some("http://localhost:3000/news")
        );

        assert_eq!(
            validate_post_assets(vec![PostAssetInput {
                url: "  ".into(),
                is_primary: true,
                description: None,
                cloudinary_public_id: None,
            }])
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            validate_post_assets(vec![PostAssetInput {
                url: "/img.jpg".into(),
                is_primary: false,
                description: None,
                cloudinary_public_id: Some("a".repeat(256)),
            }])
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let too_many: Vec<PostAssetInput> = (0..51)
            .map(|idx| PostAssetInput {
                url: format!("/img-{idx}.jpg"),
                is_primary: false,
                description: None,
                cloudinary_public_id: None,
            })
            .collect();
        assert_eq!(
            validate_post_assets(too_many).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let defaulted = validate_post_assets(vec![
            PostAssetInput {
                url: " /first.jpg ".into(),
                is_primary: false,
                description: Some(" Ảnh 1 ".into()),
                cloudinary_public_id: Some(" ocean/first ".into()),
            },
            PostAssetInput {
                url: "/second.jpg".into(),
                is_primary: false,
                description: None,
                cloudinary_public_id: None,
            },
        ])
        .unwrap();
        assert!(defaulted[0].is_primary);
        assert!(!defaulted[1].is_primary);
        assert_eq!(defaulted[0].url, "/first.jpg");
        assert_eq!(defaulted[0].description.as_deref(), Some("Ảnh 1"));
        assert_eq!(
            defaulted[0].cloudinary_public_id.as_deref(),
            Some("ocean/first")
        );

        let dedup_primary = validate_post_assets(vec![
            PostAssetInput {
                url: "/a.jpg".into(),
                is_primary: false,
                description: None,
                cloudinary_public_id: None,
            },
            PostAssetInput {
                url: "/b.jpg".into(),
                is_primary: true,
                description: None,
                cloudinary_public_id: None,
            },
            PostAssetInput {
                url: "/c.jpg".into(),
                is_primary: true,
                description: None,
                cloudinary_public_id: None,
            },
        ])
        .unwrap();
        assert!(!dedup_primary[0].is_primary);
        assert!(dedup_primary[1].is_primary);
        assert!(!dedup_primary[2].is_primary);
    }

    #[test]
    fn query_enums_deserialize_and_map_filter_strings() {
        assert_eq!(PostTypeFilter::All.as_filter_str(), None);
        assert_eq!(PostTypeFilter::News.as_filter_str(), Some("news"));
        assert_eq!(PostTypeFilter::Activity.as_filter_str(), Some("activity"));
        assert_eq!(PostTypeFilter::Event.as_filter_str(), Some("event"));
        assert_eq!(
            PostTypeFilter::Announcement.as_filter_str(),
            Some("announcement")
        );
        assert_eq!(PostTypeFilter::Project.as_filter_str(), Some("project"));
        assert!(serde_json::from_str::<PostTypeFilter>(r#""draft""#).is_err());

        assert_eq!(AdminPostTypeFilter::All.as_filter_str(), None);
        assert_eq!(AdminPostTypeFilter::Draft.as_filter_str(), Some("draft"));

        assert_eq!(PostTimeRange::All.as_str(), "all");
        assert_eq!(
            serde_json::from_str::<PostTimeRange>(r#""7d""#).unwrap(),
            PostTimeRange::Last7Days
        );
        assert_eq!(
            serde_json::from_str::<PostTimeRange>(r#""30d""#).unwrap(),
            PostTimeRange::Last30Days
        );
        assert_eq!(
            serde_json::from_str::<PostTimeRange>(r#""90d""#).unwrap(),
            PostTimeRange::Last90Days
        );
        assert_eq!(
            serde_json::from_str::<PostTimeRange>(r#""year""#).unwrap(),
            PostTimeRange::ThisYear
        );

        assert_eq!(PostPublishStatus::All.as_str(), "all");
        assert_eq!(PostPublishStatus::Published.as_str(), "published");
        assert_eq!(PostPublishStatus::Unpublished.as_str(), "unpublished");
        assert_eq!(PostPublishStatus::Scheduled.as_str(), "scheduled");

        assert_eq!(PostSortOrder::Desc.as_str(), "desc");
        assert_eq!(PostSortOrder::Asc.as_str(), "asc");
    }

    #[tokio::test]
    async fn all_admin_post_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        let admin_routes = [
            (Method::GET, "/admin/posts".to_string()),
            (Method::POST, "/admin/posts".to_string()),
            (Method::GET, format!("/admin/posts/{sample_id}")),
            (Method::PUT, format!("/admin/posts/{sample_id}")),
            (Method::DELETE, format!("/admin/posts/{sample_id}")),
        ];

        for (method, path) in admin_routes {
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
                        .header(AUTHORIZATION, "Bearer invalid.jwt")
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
    async fn handlers_enforce_validation_and_empty_ids_before_db() {
        let state = lazy_state();

        assert_eq!(
            get_post_detail(State(state.clone()), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            get_admin_post_detail(State(state.clone()), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );

        let mut invalid_create = base_post_request();
        invalid_create.title = "   ".into();
        assert_eq!(
            create_post(
                State(state.clone()),
                Extension(dummy_auth_user()),
                AuditContext::default(),
                Json(invalid_create),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_post(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(base_post_request()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        let mut invalid_update = base_post_request();
        invalid_update.is_external = true;
        invalid_update.source_url = None;
        assert_eq!(
            update_post(
                State(state.clone()),
                AuditContext::default(),
                Path("550e8400-e29b-41d4-a716-446655440000".into()),
                Json(invalid_update),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            delete_post(State(state), AuditContext::default(), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );
    }

    #[test]
    fn assembles_slim_public_and_admin_post_lists_with_cover_and_counts() {
        let covers = vec![
            PostCoverAssetRow {
                id: "a-1".into(),
                post_id: "p-1".into(),
                is_primary: false,
                url: "https://example.com/1.jpg".into(),
                description: None,
            },
            PostCoverAssetRow {
                id: "a-2".into(),
                post_id: "p-1".into(),
                is_primary: true,
                url: "https://example.com/cover.jpg".into(),
                description: Some("Bìa".into()),
            },
        ];
        let counts = vec![PostAssetCountRow {
            post_id: "p-1".into(),
            count: 4,
        }];

        let public_items = assemble_public_post_list(
            vec![PublicPostListBaseRow {
                id: "p-1".into(),
                title: "Bản tin san hô".into(),
                description: None,
                content_excerpt: Some("Đoạn trích".into()),
                post_type: PostType::News,
                is_external: false,
                published_at: Some("2026-12-20T00:00:00Z".into()),
                source_published_at: None,
                source_url: None,
                source_author: None,
                created_at: "2026-12-20T00:00:00Z".into(),
                updated_at: "2026-12-20T00:00:00Z".into(),
            }],
            covers.clone(),
            counts.clone(),
        );
        let public_json = serde_json::to_value(&public_items).unwrap();
        assert_eq!(public_json[0]["assets"].as_array().unwrap().len(), 1);
        assert_eq!(public_json[0]["assets"][0]["id"], "a-2");
        assert_eq!(public_json[0]["assets_count"], 4);
        assert_eq!(public_json[0]["content_excerpt"], "Đoạn trích");
        assert!(public_json[0].get("content").is_none());
        assert!(public_json[0]["assets"][0].get("cloudinary_public_id").is_none());

        let admin_items = assemble_admin_post_list(
            vec![AdminPostListBaseRow {
                id: "p-1".into(),
                author_id: Some("u-1".into()),
                author_name: Some("Admin".into()),
                title: "Bản tin san hô".into(),
                post_type: PostType::News,
                is_external: false,
                published_at: Some("2026-12-20T00:00:00Z".into()),
                source_published_at: None,
                source_url: None,
                source_author: None,
                created_at: "2026-12-20T00:00:00Z".into(),
                updated_at: "2026-12-20T00:00:00Z".into(),
            }],
            covers,
            counts,
        );
        let admin_json = serde_json::to_value(&admin_items).unwrap();
        assert_eq!(admin_json[0]["assets"].as_array().unwrap().len(), 1);
        assert_eq!(admin_json[0]["assets_count"], 4);
        assert!(admin_json[0].get("description").is_none());
        assert!(admin_json[0].get("content").is_none());
    }
}
