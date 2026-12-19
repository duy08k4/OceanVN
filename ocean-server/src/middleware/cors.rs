use std::time::Duration;

use axum::http::{
    HeaderValue, Method,
    header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE},
};
use tower_http::cors::CorsLayer;

const CORS_PREFLIGHT_MAX_AGE_SECS: u64 = 3600;

fn push_origins(raw: Option<&str>, seen: &mut Vec<String>, parsed: &mut Vec<HeaderValue>) {
    let Some(raw_value) = raw else {
        return;
    };

    for item in raw_value.split(',') {
        let normalized = item.trim().trim_end_matches('/');
        if normalized.is_empty() || seen.iter().any(|existing| existing == normalized) {
            continue;
        }

        match HeaderValue::from_str(normalized) {
            Ok(header) => {
                seen.push(normalized.to_string());
                parsed.push(header);
            }
            Err(err) => {
                eprintln!("Ignoring invalid CORS origin `{normalized}`: {err}");
            }
        }
    }
}

/// Collects valid, deduplicated CORS origins from `FE_LOCAL`, `FE_PRODUCTION`,
/// and optional comma-separated `CORS_ALLOWED_ORIGINS`, normalizing trailing `/`.
pub(crate) fn collect_allowed_origins(
    fe_local: Option<&str>,
    fe_production: Option<&str>,
    extra_origins: Option<&str>,
) -> Vec<HeaderValue> {
    let mut parsed = Vec::new();
    let mut seen = Vec::new();

    push_origins(fe_local, &mut seen, &mut parsed);
    push_origins(fe_production, &mut seen, &mut parsed);
    push_origins(extra_origins, &mut seen, &mut parsed);

    parsed
}

/// Builds a `CorsLayer` from explicit `FE_LOCAL`, `FE_PRODUCTION`, and optional `CORS_ALLOWED_ORIGINS` values.
pub fn build_cors_layer_from_env(
    fe_local: Option<&str>,
    fe_production: Option<&str>,
    extra_origins: Option<&str>,
) -> CorsLayer {
    let origins = collect_allowed_origins(fe_local, fe_production, extra_origins);
    if origins.is_empty() {
        eprintln!(
            "Warning: no CORS origins configured; set FE_LOCAL, FE_PRODUCTION, or CORS_ALLOWED_ORIGINS"
        );
    }

    CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
            Method::OPTIONS,
        ])
        .allow_headers([AUTHORIZATION, CONTENT_TYPE, ACCEPT])
        .allow_credentials(true)
        .max_age(Duration::from_secs(CORS_PREFLIGHT_MAX_AGE_SECS))
}

/// Builds the application CORS layer from `FE_LOCAL`, `FE_PRODUCTION`, and optional `CORS_ALLOWED_ORIGINS`.
pub fn build_cors_layer() -> CorsLayer {
    let fe_local = std::env::var("FE_LOCAL").ok();
    let fe_production = std::env::var("FE_PRODUCTION").ok();
    let extra_origins = std::env::var("CORS_ALLOWED_ORIGINS").ok();

    build_cors_layer_from_env(
        fe_local.as_deref(),
        fe_production.as_deref(),
        extra_origins.as_deref(),
    )
}

#[cfg(test)]
mod tests {
    use axum::{
        Router,
        body::Body,
        http::{
            HeaderValue, Method, Request, StatusCode,
            header::{
                ACCESS_CONTROL_ALLOW_CREDENTIALS, ACCESS_CONTROL_ALLOW_HEADERS,
                ACCESS_CONTROL_ALLOW_METHODS, ACCESS_CONTROL_ALLOW_ORIGIN,
                ACCESS_CONTROL_REQUEST_HEADERS, ACCESS_CONTROL_REQUEST_METHOD, ORIGIN,
            },
        },
        routing::get,
    };
    use tower::ServiceExt;

    use super::{build_cors_layer_from_env, collect_allowed_origins};

    #[test]
    fn collects_and_normalizes_origins_from_env_vars() {
        assert!(collect_allowed_origins(None, None, None).is_empty());
        assert!(collect_allowed_origins(Some("  "), Some(""), Some(" , ")).is_empty());

        let configured = collect_allowed_origins(
            Some(" http://localhost:3000/ "),
            Some("https://oceanvn.sinhvatbienvietnam-web.workers.dev/"),
            Some("https://oceanvn.vn/, https://oceanvn.sinhvatbienvietnam-web.workers.dev, "),
        );
        assert_eq!(
            configured,
            vec![
                HeaderValue::from_static("http://localhost:3000"),
                HeaderValue::from_static("https://oceanvn.sinhvatbienvietnam-web.workers.dev"),
                HeaderValue::from_static("https://oceanvn.vn"),
            ]
        );
    }

    #[tokio::test]
    async fn allows_preflight_and_credentials_for_configured_origins_only() {
        let app = Router::new()
            .route("/auth/me", get(|| async { StatusCode::OK }))
            .layer(build_cors_layer_from_env(
                Some("http://localhost:3000/"),
                Some("https://oceanvn.sinhvatbienvietnam-web.workers.dev/"),
                None,
            ));

        for origin in [
            "http://localhost:3000",
            "https://oceanvn.sinhvatbienvietnam-web.workers.dev",
        ] {
            let preflight = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::OPTIONS)
                        .uri("/auth/me")
                        .header(ORIGIN, origin)
                        .header(ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(
                            ACCESS_CONTROL_REQUEST_HEADERS,
                            "authorization, content-type",
                        )
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();

            assert_eq!(preflight.status(), StatusCode::OK, "origin={origin}");
            assert_eq!(
                preflight.headers().get(ACCESS_CONTROL_ALLOW_ORIGIN),
                Some(&HeaderValue::from_str(origin).unwrap())
            );
            assert_eq!(
                preflight.headers().get(ACCESS_CONTROL_ALLOW_CREDENTIALS),
                Some(&HeaderValue::from_static("true"))
            );
            assert!(
                preflight
                    .headers()
                    .contains_key(ACCESS_CONTROL_ALLOW_METHODS)
            );
            assert!(
                preflight
                    .headers()
                    .contains_key(ACCESS_CONTROL_ALLOW_HEADERS)
            );
        }

        let blocked = app
            .oneshot(
                Request::builder()
                    .method(Method::GET)
                    .uri("/auth/me")
                    .header(ORIGIN, "https://untrusted.example")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::OK);
        assert!(!blocked.headers().contains_key(ACCESS_CONTROL_ALLOW_ORIGIN));

        let empty_cors_app = Router::new()
            .route("/auth/me", get(|| async { StatusCode::OK }))
            .layer(build_cors_layer_from_env(None, None, None));

        let rejected = empty_cors_app
            .oneshot(
                Request::builder()
                    .method(Method::GET)
                    .uri("/auth/me")
                    .header(ORIGIN, "http://localhost:3000")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(rejected.status(), StatusCode::OK);
        assert!(!rejected.headers().contains_key(ACCESS_CONTROL_ALLOW_ORIGIN));
    }
}
