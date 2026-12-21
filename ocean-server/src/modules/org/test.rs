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
            org::{
                controller,
                dto::{
                    ContributionQrUpsertRequest, PartnerUpsertRequest, PersonUpsertRequest,
                    UpsertContributionFormRequest, UpsertOrganizationRequest,
                },
                service::{
                    compute_removed_public_ids, create_contribution_qr, create_contributor,
                    create_member, create_partner, delete_contribution_form,
                    delete_contribution_qr, delete_contributor, delete_member, delete_partner,
                    normalize_optional, normalize_optional_max, require_non_empty,
                    require_non_empty_max, update_contribution_qr, update_contributor,
                    update_member, update_partner, upsert_contribution_form, upsert_organization,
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
    fn validates_and_normalizes_org_inputs() {
        assert_eq!(normalize_optional(None), None);
        assert_eq!(normalize_optional(Some("   ".into())), None);
        assert_eq!(
            normalize_optional(Some("  OceanVN  ".into())),
            Some("OceanVN".into())
        );

        assert!(require_non_empty("   ".into(), "Name").is_err());
        assert_eq!(
            require_non_empty("  OceanVN  ".into(), "Name").unwrap(),
            "OceanVN"
        );

        assert!(require_non_empty_max("a".repeat(21), "Kind", 20).is_err());
        assert_eq!(
            require_non_empty_max("  media  ".into(), "Kind", 20).unwrap(),
            "media"
        );

        assert_eq!(normalize_optional_max(Some("   ".into()), "PID", 255).unwrap(), None);
        assert!(normalize_optional_max(Some("p".repeat(256)), "PID", 255).is_err());
        assert_eq!(
            compute_removed_public_ids(Some("svbvn_web/org/members/a"), Some("svbvn_web/org/members/a")),
            Vec::<String>::new()
        );
        assert_eq!(
            compute_removed_public_ids(Some("svbvn_web/org/members/a"), Some("svbvn_web/org/members/b")),
            vec!["svbvn_web/org/members/a".to_string()]
        );
        assert_eq!(
            compute_removed_public_ids(Some("svbvn_web/org/members/a"), None),
            vec!["svbvn_web/org/members/a".to_string()]
        );
    }

    #[tokio::test]
    async fn all_admin_org_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        let admin_routes = [
            (Method::PUT, "/admin/org".to_string()),
            (Method::GET, "/admin/org/members".to_string()),
            (Method::POST, "/admin/org/members".to_string()),
            (Method::PUT, format!("/admin/org/members/{sample_id}")),
            (Method::DELETE, format!("/admin/org/members/{sample_id}")),
            (Method::GET, "/admin/org/contributors".to_string()),
            (Method::POST, "/admin/org/contributors".to_string()),
            (Method::PUT, format!("/admin/org/contributors/{sample_id}")),
            (
                Method::DELETE,
                format!("/admin/org/contributors/{sample_id}"),
            ),
            (Method::GET, "/admin/org/partners".to_string()),
            (Method::POST, "/admin/org/partners".to_string()),
            (Method::PUT, format!("/admin/org/partners/{sample_id}")),
            (Method::DELETE, format!("/admin/org/partners/{sample_id}")),
            (Method::GET, "/admin/org/contributions".to_string()),
            (Method::POST, "/admin/org/contribution-qrs".to_string()),
            (
                Method::PUT,
                format!("/admin/org/contribution-qrs/{sample_id}"),
            ),
            (
                Method::DELETE,
                format!("/admin/org/contribution-qrs/{sample_id}"),
            ),
            (Method::PUT, "/admin/org/contribution-forms".to_string()),
            (
                Method::DELETE,
                format!("/admin/org/contribution-forms/{sample_id}"),
            ),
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
    async fn org_handlers_enforce_validation_and_empty_id_not_found() {
        let state = lazy_state();

        let org_err = upsert_organization(
            State(state.clone()),
            AuditContext::default(),
            Json(UpsertOrganizationRequest {
                name: "   ".into(),
                foreword: None,
                introduction: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(org_err.0, StatusCode::BAD_REQUEST);

        let member_err = create_member(
            State(state.clone()),
            AuditContext::default(),
            Json(PersonUpsertRequest {
                name: "   ".into(),
                thumbnail: None,
                cloudinary_public_id: None,
                affiliation: None,
                description: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(member_err.0, StatusCode::BAD_REQUEST);

        let member_pid_err = create_member(
            State(state.clone()),
            AuditContext::default(),
            Json(PersonUpsertRequest {
                name: "Member A".into(),
                thumbnail: Some("https://res.cloudinary.com/demo/image/upload/a.jpg".into()),
                cloudinary_public_id: Some("x".repeat(256)),
                affiliation: None,
                description: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(member_pid_err.0, StatusCode::BAD_REQUEST);

        let contributor_err = create_contributor(
            State(state.clone()),
            AuditContext::default(),
            Json(PersonUpsertRequest {
                name: "   ".into(),
                thumbnail: None,
                cloudinary_public_id: None,
                affiliation: None,
                description: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(contributor_err.0, StatusCode::BAD_REQUEST);

        let partner_err = create_partner(
            State(state.clone()),
            AuditContext::default(),
            Json(PartnerUpsertRequest {
                name: "VNIO".into(),
                logo_url: "   ".into(),
                cloudinary_public_id: None,
                website_url: "https://vnio.org.vn".into(),
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(partner_err.0, StatusCode::BAD_REQUEST);

        let qr_err = create_contribution_qr(
            State(state.clone()),
            AuditContext::default(),
            Json(ContributionQrUpsertRequest {
                group_name: None,
                representative: "OceanVN".into(),
                account_number: "1".repeat(51),
                bank_name: "VCB".into(),
                qr_url: "/qr.png".into(),
                cloudinary_public_id: None,
                note: None,
                is_active: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(qr_err.0, StatusCode::BAD_REQUEST);

        let form_err = upsert_contribution_form(
            State(state.clone()),
            AuditContext::default(),
            Json(UpsertContributionFormRequest {
                kind: "k".repeat(21),
                title: "Media".into(),
                form_url: "https://forms.gle/test".into(),
                is_active: None,
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(form_err.0, StatusCode::BAD_REQUEST);

        assert_eq!(
            update_member(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(PersonUpsertRequest {
                    name: "A".into(),
                    thumbnail: None,
                    cloudinary_public_id: None,
                    affiliation: None,
                    description: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            delete_member(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            update_contributor(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(PersonUpsertRequest {
                    name: "A".into(),
                    thumbnail: None,
                    cloudinary_public_id: None,
                    affiliation: None,
                    description: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            delete_contributor(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            update_partner(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(PartnerUpsertRequest {
                    name: "VNIO".into(),
                    logo_url: "/logo.png".into(),
                    cloudinary_public_id: None,
                    website_url: "https://vnio.org.vn".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            delete_partner(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            update_contribution_qr(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(ContributionQrUpsertRequest {
                    group_name: None,
                    representative: "Rep".into(),
                    account_number: "123".into(),
                    bank_name: "VCB".into(),
                    qr_url: "/qr.png".into(),
                    cloudinary_public_id: None,
                    note: None,
                    is_active: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            delete_contribution_qr(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            delete_contribution_form(
                State(state),
                AuditContext::default(),
                Path("   ".into()),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );
    }
}
