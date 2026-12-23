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
                    SpeciesBulkDeleteRequest, SpeciesBulkPatchItem, SpeciesBulkPatchRequest,
                    SpeciesBulkUpdateItem, SpeciesBulkUpdateRequest, SpeciesCreateInput,
                    SpeciesUpdateInput, ThreatenedLevelUpsertRequest, ThumbnailInput,
                },
                service::{
                    CommonNameRow, SpeciesListBaseRow, SpeciesListCountsRow, SpeciesMapBaseRow,
                    SpeciesMapCommonNameRow, SpeciesMapCoordinateRow, SpeciesMapThumbnailRow,
                    SpeciesMapThumbnailSlimRow, ThumbnailRow, assemble_species_list_items,
                    assemble_species_map_items, bulk_create_species,
                    bulk_delete_species, bulk_patch_species, bulk_update_species,
                    collect_removed_thumbnail_public_ids, create_species, create_threatened_level,
                    delete_species, delete_threatened_level, get_species_detail, update_species,
                    update_threatened_level, validate_common_names, validate_coordinates,
                    validate_create_input, validate_references, validate_threatened_level_input,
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
            (Method::PATCH, "/admin/species/bulk".to_string()),
            (Method::DELETE, "/admin/species/bulk".to_string()),
            (
                Method::POST,
                "/admin/species/threatened-levels".to_string(),
            ),
            (
                Method::PUT,
                format!("/admin/species/threatened-levels/{sample_id}"),
            ),
            (
                Method::DELETE,
                format!("/admin/species/threatened-levels/{sample_id}"),
            ),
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

    #[test]
    fn collects_removed_cloudinary_public_ids_on_thumbnail_diff() {
        let make_thumb = |pid: Option<&str>| ThumbnailRow {
            id: "id".into(),
            species_id: "sp".into(),
            description: None,
            thumbnail: Some("https://res.cloudinary.com/demo/image/upload/x.jpg".into()),
            is_primary: false,
            cloudinary_public_id: pid.map(str::to_string),
        };

        let before = vec![
            make_thumb(Some("svbvn_web/species/keep")),
            make_thumb(Some("svbvn_web/species/old-1")),
            make_thumb(Some("svbvn_web/species/old-1")),
            make_thumb(Some("   ")),
            make_thumb(None),
        ];
        let after = vec![
            make_thumb(Some("svbvn_web/species/keep")),
            make_thumb(Some("svbvn_web/species/new-2")),
        ];

        assert_eq!(
            collect_removed_thumbnail_public_ids(&before, &after),
            vec!["svbvn_web/species/old-1"]
        );
    }

    #[tokio::test]
    async fn threatened_level_validation_and_empty_ids_work_before_db() {
        let valid = validate_threatened_level_input(ThreatenedLevelUpsertRequest {
            level: 4,
            hex_color: " #f9e814 ".into(),
            threatened_code: " vu ".into(),
            label: "  Sắp nguy cấp  ".into(),
        })
        .unwrap();
        assert_eq!(valid.level, 4);
        assert_eq!(valid.hex_color, "#F9E814");
        assert_eq!(valid.threatened_code, "VU");
        assert_eq!(valid.label, "Sắp nguy cấp");

        let expanded = validate_threatened_level_input(ThreatenedLevelUpsertRequest {
            level: 0,
            hex_color: "#fff".into(),
            threatened_code: "ne".into(),
            label: "Chưa đánh giá".into(),
        })
        .unwrap();
        assert_eq!(expanded.hex_color, "#FFFFFF");

        assert_eq!(
            validate_threatened_level_input(ThreatenedLevelUpsertRequest {
                level: -1,
                hex_color: "#FFFFFF".into(),
                threatened_code: "NE".into(),
                label: "Test".into(),
            })
            .err()
            .unwrap()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            validate_threatened_level_input(ThreatenedLevelUpsertRequest {
                level: 1,
                hex_color: "FFFFFF".into(),
                threatened_code: "DD".into(),
                label: "Test".into(),
            })
            .err()
            .unwrap()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            validate_threatened_level_input(ThreatenedLevelUpsertRequest {
                level: 1,
                hex_color: "#FFFFFF".into(),
                threatened_code: "TOO_LONG".into(),
                label: "Test".into(),
            })
            .err()
            .unwrap()
            .0,
            StatusCode::BAD_REQUEST
        );

        let state = lazy_state();
        assert_eq!(
            create_threatened_level(
                State(state.clone()),
                AuditContext::default(),
                Json(ThreatenedLevelUpsertRequest {
                    level: 1,
                    hex_color: "bad-hex".into(),
                    threatened_code: "DD".into(),
                    label: "Label".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        assert_eq!(
            update_threatened_level(
                State(state.clone()),
                AuditContext::default(),
                Path("   ".into()),
                Json(ThreatenedLevelUpsertRequest {
                    level: 1,
                    hex_color: "#D1D1C6".into(),
                    threatened_code: "DD".into(),
                    label: "Thiếu dữ liệu".into(),
                }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::NOT_FOUND
        );

        assert_eq!(
            delete_threatened_level(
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

    #[test]
    fn assembles_slim_map_items_by_species_id() {
        let items = assemble_species_map_items(
            vec![
                SpeciesMapBaseRow {
                    id: "sp-1".into(),
                    group: Some("San hô cứng".into()),
                    family: Some("Acroporidae".into()),
                    genus: Some("Isopora".into()),
                    species: "Isopora palifera (Lamarck, 1816)".into(),
                    threatened_symbol: Some("NT".into()),
                },
                SpeciesMapBaseRow {
                    id: "sp-2".into(),
                    group: None,
                    family: None,
                    genus: None,
                    species: "Acropora millepora".into(),
                    threatened_symbol: None,
                },
            ],
            vec![SpeciesMapCommonNameRow {
                species_id: "sp-1".into(),
                name: Some("San hô sừng".into()),
            }],
            vec![
                SpeciesMapCoordinateRow {
                    species_id: "sp-1".into(),
                    latitude: Some(16.5),
                    longitude: Some(112.0),
                },
                SpeciesMapCoordinateRow {
                    species_id: "sp-1".into(),
                    latitude: Some(10.7),
                    longitude: Some(115.8),
                },
            ],
            vec![SpeciesMapThumbnailSlimRow {
                species_id: "sp-1".into(),
                thumbnail: Some("https://example.com/a.jpg".into()),
            }],
        );

        assert_eq!(items.len(), 2);
        let serialized = serde_json::to_value(&items).unwrap();
        assert_eq!(serialized[0]["id"], "sp-1");
        assert_eq!(serialized[0]["coordinates"].as_array().unwrap().len(), 2);
        assert_eq!(serialized[0]["thumbnails"].as_array().unwrap().len(), 1);
        assert!(serialized[0].get("phylum").is_none());
        assert!(serialized[0].get("class").is_none());
        assert!(serialized[0].get("order").is_none());
        assert!(serialized[0].get("description").is_none());
        assert!(serialized[0].get("references").is_none());
        assert!(serialized[0]["common_names"][0].get("id").is_none());
        assert!(serialized[0]["common_names"][0].get("species_id").is_none());
        assert!(serialized[0]["coordinates"][0].get("id").is_none());
        assert!(serialized[0]["coordinates"][0].get("species_id").is_none());
        assert!(serialized[0]["thumbnails"][0].get("id").is_none());
        assert!(serialized[0]["thumbnails"][0].get("species_id").is_none());
        assert!(serialized[0]["thumbnails"][0].get("description").is_none());
        assert!(serialized[0]["thumbnails"][0].get("is_primary").is_none());
        assert_eq!(serialized[1]["coordinates"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn assembles_slim_species_list_items_for_public_and_admin_views() {
        let bases = || {
            vec![
                SpeciesListBaseRow {
                    id: "sp-1".into(),
                    group: Some("San hô".into()),
                    family: Some("Acroporidae".into()),
                    genus: Some("Acropora".into()),
                    species: "Acropora millepora (Ehrenberg, 1834)".into(),
                    threatened_symbol: Some("VU".into()),
                },
                SpeciesListBaseRow {
                    id: "sp-2".into(),
                    group: None,
                    family: None,
                    genus: None,
                    species: "Porites lutea".into(),
                    threatened_symbol: None,
                },
            ]
        };

        let names = || {
            vec![
                CommonNameRow {
                    id: "cn-1".into(),
                    species_id: "sp-1".into(),
                    name: Some("San hô sừng".into()),
                },
                CommonNameRow {
                    id: "cn-2".into(),
                    species_id: "sp-1".into(),
                    name: Some("Tên phụ 2".into()),
                },
            ]
        };

        let thumbs = || {
            vec![
                SpeciesMapThumbnailRow {
                    id: "t-1".into(),
                    species_id: "sp-1".into(),
                    description: Some("Phụ".into()),
                    thumbnail: Some("https://example.com/1.jpg".into()),
                    is_primary: false,
                },
                SpeciesMapThumbnailRow {
                    id: "t-2".into(),
                    species_id: "sp-1".into(),
                    description: Some("Chính".into()),
                    thumbnail: Some("https://example.com/2.jpg".into()),
                    is_primary: true,
                },
            ]
        };

        let public_items =
            assemble_species_list_items(bases(), names(), thumbs(), false, Vec::new());
        let public_json = serde_json::to_value(&public_items).unwrap();
        assert_eq!(public_json[0]["common_names"].as_array().unwrap().len(), 1);
        assert_eq!(public_json[0]["thumbnails"].as_array().unwrap().len(), 1);
        assert_eq!(public_json[0]["thumbnails"][0]["id"], "t-2");
        assert!(public_json[0].get("counts").is_none());
        assert!(public_json[0].get("description").is_none());
        assert!(public_json[0].get("phylum").is_none());
        assert!(public_json[0].get("coordinates").is_none());

        let admin_items = assemble_species_list_items(
            bases(),
            names(),
            thumbs(),
            true,
            vec![SpeciesListCountsRow {
                species_id: "sp-1".into(),
                common_names: 2,
                coordinates: 4,
                references: 3,
                thumbnails: 5,
            }],
        );
        let admin_json = serde_json::to_value(&admin_items).unwrap();
        assert_eq!(admin_json[0]["counts"]["common_names"], 2);
        assert_eq!(admin_json[0]["counts"]["coordinates"], 4);
        assert_eq!(admin_json[0]["counts"]["references"], 3);
        assert_eq!(admin_json[0]["counts"]["thumbnails"], 5);
        assert_eq!(admin_json[1]["counts"]["coordinates"], 0);
    }

    #[tokio::test]
    async fn bulk_patch_species_validates_empty_oversized_and_item_inputs_before_db() {
        let state = lazy_state();

        assert_eq!(
            bulk_patch_species(
                State(state.clone()),
                AuditContext::default(),
                Json(SpeciesBulkPatchRequest { items: vec![] }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let too_many: Vec<SpeciesBulkPatchItem> = (0..101)
            .map(|i| SpeciesBulkPatchItem {
                id: format!("id-{i}"),
                species: format!("Acropora sp {i}"),
                group: None,
                threatened_symbol: None,
            })
            .collect();
        assert_eq!(
            bulk_patch_species(
                State(state.clone()),
                AuditContext::default(),
                Json(SpeciesBulkPatchRequest { items: too_many }),
            )
            .await
            .unwrap_err()
            .0,
            StatusCode::BAD_REQUEST
        );

        let blank_name = bulk_patch_species(
            State(state.clone()),
            AuditContext::default(),
            Json(SpeciesBulkPatchRequest {
                items: vec![SpeciesBulkPatchItem {
                    id: "550e8400-e29b-41d4-a716-446655440000".into(),
                    species: "   ".into(),
                    group: Some("San hô".into()),
                    threatened_symbol: Some("vu".into()),
                }],
            }),
        )
        .await
        .unwrap_err();
        assert_eq!(blank_name.0, StatusCode::BAD_REQUEST);
        assert!(blank_name.1.0["message"].as_str().unwrap().contains("Item #1"));
    }
}
