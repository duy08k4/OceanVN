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
        config::state::AppState,
        modules::{
            audit::service::AuditContext,
            documents::{
                controller,
                dto::{DocumentSortOption, DocumentUpsertRequest, DocumentYearPeriod},
                service::{
                    create_document, delete_document, get_document_detail, normalize_optional,
                    update_document, validate_document_input,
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

    #[test]
    fn validates_document_inputs_and_serde_abstract_alias() {
        assert_eq!(normalize_optional(None), None);
        assert_eq!(normalize_optional(Some("  ".into())), None);

        let missing_name: DocumentUpsertRequest = serde_json::from_str(
            r#"{"name":"   ","path":"https://example.com/a.pdf"}"#,
        )
        .unwrap();
        assert_eq!(
            validate_document_input(missing_name).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let missing_path: DocumentUpsertRequest = serde_json::from_str(
            r#"{"name":"Báo cáo","path":"   "}"#,
        )
        .unwrap();
        assert_eq!(
            validate_document_input(missing_path).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let long_year = DocumentUpsertRequest {
            name: "Báo cáo".into(),
            path: "https://example.com/a.pdf".into(),
            release_year: Some("2020 - 2026".into()),
            author: None,
            locality: None,
            abstract_text: None,
        };
        assert_eq!(
            validate_document_input(long_year).unwrap_err().0,
            StatusCode::BAD_REQUEST
        );

        let valid: DocumentUpsertRequest = serde_json::from_str(
            r#"{
                "name": "  Báo cáo cá rạn  ",
                "path": "  https://example.com/a.pdf  ",
                "release_year": " 2025 ",
                "author": "  OceanVN  ",
                "locality": "  Nha Trang  ",
                "abstract": "  Tóm tắt nội dung  "
            }"#,
        )
        .unwrap();
        let parsed = validate_document_input(valid).unwrap();
        assert_eq!(parsed.name, "Báo cáo cá rạn");
        assert_eq!(parsed.path, "https://example.com/a.pdf");
        assert_eq!(parsed.release_year.as_deref(), Some("2025"));
        assert_eq!(parsed.author.as_deref(), Some("OceanVN"));
        assert_eq!(parsed.locality.as_deref(), Some("Nha Trang"));
        assert_eq!(parsed.abstract_text.as_deref(), Some("Tóm tắt nội dung"));
    }

    #[test]
    fn query_enums_serialize_expected_filter_strings() {
        assert_eq!(DocumentYearPeriod::All.as_str(), "all");
        assert_eq!(DocumentYearPeriod::From2020Now.as_str(), "2020-now");
        assert_eq!(DocumentYearPeriod::From2010To2019.as_str(), "2010-2019");
        assert_eq!(DocumentYearPeriod::Before2010.as_str(), "before-2010");

        assert_eq!(DocumentSortOption::YearDesc.as_str(), "year-desc");
        assert_eq!(DocumentSortOption::YearAsc.as_str(), "year-asc");
        assert_eq!(DocumentSortOption::NameAsc.as_str(), "name-asc");
    }

    #[tokio::test]
    async fn all_admin_document_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        let admin_routes = [
            (Method::POST, "/admin/documents".to_string()),
            (Method::PUT, format!("/admin/documents/{sample_id}")),
            (Method::DELETE, format!("/admin/documents/{sample_id}")),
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
            get_document_detail(State(state.clone()), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            create_document(
                State(state.clone()),
                AuditContext::default(),
                Json(DocumentUpsertRequest {
                    name: "   ".into(),
                    path: "https://example.com".into(),
                    release_year: None,
                    author: None,
                    locality: None,
                    abstract_text: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_document(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(DocumentUpsertRequest {
                    name: "Doc".into(),
                    path: "https://example.com".into(),
                    release_year: None,
                    author: None,
                    locality: None,
                    abstract_text: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            delete_document(State(state), AuditContext::default(), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );
    }
}
