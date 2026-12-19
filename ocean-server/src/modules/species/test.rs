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
            species::{
                controller,
                dto::{
                    CommonNameInput, CoordinateInput, ReferenceInput, SpeciesBulkCreateRequest,
                    SpeciesBulkDeleteRequest, SpeciesBulkUpdateItem, SpeciesBulkUpdateRequest,
                    SpeciesCreateInput, SpeciesUpdateInput, ThumbnailInput,
                },
                service::{
                    bulk_create_species, bulk_delete_species, bulk_update_species, create_species,
                    delete_species, get_species_detail, update_species, validate_common_names,
                    validate_coordinates, validate_create_input, validate_references,
                    validate_thumbnails,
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

    fn minimal_create(species: &str) -> SpeciesCreateInput {
        SpeciesCreateInput {
            species: species.into(),
            group: None,
            phylum: None,
            class: None,
            order: None,
            family: None,
            genus: None,
            threatened_symbol: None,
            impact: None,
            description: None,
            characteristic: None,
            habitat: None,
            vietnam_distribution: None,
            global_distribution: None,
            common_names: vec![],
            coordinates: vec![],
            references: vec![],
            thumbnails: vec![],
        }
    }

    #[test]
    fn validates_species_and_child_lists() {
        assert!(validate_create_input(minimal_create("   ")).is_err());
        assert!(validate_create_input(minimal_create(&"a".repeat(256))).is_err());

        let mut valid = minimal_create("  Isopora palifera (Lamarck, 1816)  ");
        valid.threatened_symbol = Some(" ne ".into());
        let parsed = validate_create_input(valid).unwrap();
        assert_eq!(parsed.species, "Isopora palifera (Lamarck, 1816)");
        assert_eq!(parsed.threatened_symbol.as_deref(), Some("NE"));

        let names = validate_common_names(vec![
            CommonNameInput {
                name: " Cá ngựa đen ".into(),
            },
            CommonNameInput {
                name: "Cá ngựa đen".into(),
            },
        ])
        .unwrap();
        assert_eq!(names, vec!["Cá ngựa đen"]);

        assert!(
            validate_coordinates(vec![CoordinateInput {
                latitude: 91.0,
                longitude: 108.0,
                location_name: None,
            }])
            .is_err()
        );
        assert!(
            validate_coordinates(vec![CoordinateInput {
                latitude: 16.0,
                longitude: 181.0,
                location_name: None,
            }])
            .is_err()
        );

        let refs = validate_references(vec![
            ReferenceInput {
                path: " Sách Đỏ VN ".into(),
            },
            ReferenceInput {
                path: "Sách Đỏ VN".into(),
            },
        ])
        .unwrap();
        assert_eq!(refs, vec!["Sách Đỏ VN"]);
    }

    #[test]
    fn thumbnail_primary_normalization_picks_first_when_none_or_multiple() {
        let none_primary = validate_thumbnails(vec![
            ThumbnailInput {
                thumbnail: "https://example.com/1.jpg".into(),
                description: None,
                is_primary: false,
                cloudinary_public_id: Some("id-1".into()),
            },
            ThumbnailInput {
                thumbnail: "https://example.com/2.jpg".into(),
                description: None,
                is_primary: false,
                cloudinary_public_id: Some("id-2".into()),
            },
        ])
        .unwrap();
        assert!(none_primary[0].is_primary);
        assert!(!none_primary[1].is_primary);

        let multi_primary = validate_thumbnails(vec![
            ThumbnailInput {
                thumbnail: "https://example.com/1.jpg".into(),
                description: None,
                is_primary: true,
                cloudinary_public_id: None,
            },
            ThumbnailInput {
                thumbnail: "https://example.com/2.jpg".into(),
                description: None,
                is_primary: true,
                cloudinary_public_id: None,
            },
        ])
        .unwrap();
        assert!(multi_primary[0].is_primary);
        assert!(!multi_primary[1].is_primary);
    }

    #[tokio::test]
    async fn all_admin_species_routes_require_authentication() {
        let state = lazy_state();
        let (router, _) = controller::router().split_for_parts();
        let app = router.with_state(state.clone()).layer(Extension(state));

        let sample_id = "550e8400-e29b-41d4-a716-446655440000";
        let admin_routes = [
            (Method::POST, "/admin/species".to_string()),
            (Method::POST, "/admin/species/bulk".to_string()),
            (Method::PUT, "/admin/species/bulk".to_string()),
            (Method::DELETE, "/admin/species/bulk".to_string()),
            (Method::PUT, format!("/admin/species/{sample_id}")),
            (Method::DELETE, format!("/admin/species/{sample_id}")),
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
            get_species_detail(State(state.clone()), Path("   ".into()))
                .await
                .unwrap_err()
                .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            create_species(
                State(state.clone()),
                AuditContext::default(),
                Json(minimal_create("   ")),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            bulk_create_species(
                State(state.clone()),
                AuditContext::default(),
                Json(SpeciesBulkCreateRequest { items: vec![] }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let too_many: Vec<SpeciesCreateInput> =
            (0..101).map(|i| minimal_create(&format!("Sp {i}"))).collect();
        assert_eq!(
            bulk_create_species(
                State(state.clone()),
                AuditContext::default(),
                Json(SpeciesBulkCreateRequest { items: too_many }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let bad_batch = bulk_create_species(
            State(state.clone()),
            AuditContext::default(),
            Json(SpeciesBulkCreateRequest {
                items: vec![minimal_create("Valid sp"), minimal_create("   ")],
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(bad_batch.0, StatusCode::BAD_REQUEST);
        assert!(
            bad_batch.1.0["message"]
                .as_str()
                .unwrap()
                .contains("Item #2")
        );

        assert_eq!(
            update_species(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(SpeciesUpdateInput {
                    species: "Valid".into(),
                    group: None,
                    phylum: None,
                    class: None,
                    order: None,
                    family: None,
                    genus: None,
                    threatened_symbol: None,
                    impact: None,
                    description: None,
                    characteristic: None,
                    habitat: None,
                    vietnam_distribution: None,
                    global_distribution: None,
                    common_names: None,
                    coordinates: None,
                    references: None,
                    thumbnails: None,
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            bulk_update_species(
                State(state.clone()),
                AuditContext::default(),
                Json(SpeciesBulkUpdateRequest {
                    items: vec![SpeciesBulkUpdateItem {
                        id: "   ".into(),
                        data: SpeciesUpdateInput {
                            species: "Valid".into(),
                            group: None,
                            phylum: None,
                            class: None,
                            order: None,
                            family: None,
                            genus: None,
                            threatened_symbol: None,
                            impact: None,
                            description: None,
                            characteristic: None,
                            habitat: None,
                            vietnam_distribution: None,
                            global_distribution: None,
                            common_names: None,
                            coordinates: None,
                            references: None,
                            thumbnails: None,
                        },
                    }],
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            delete_species(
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
            bulk_delete_species(
                State(state),
                AuditContext::default(),
                Json(SpeciesBulkDeleteRequest {
                    ids: vec!["   ".into()],
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );
    }
}
