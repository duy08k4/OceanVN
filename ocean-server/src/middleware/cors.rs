use std::time::Duration;

use axum::http::{
    HeaderValue, Method,
    header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE},
};
use tower_http::cors::CorsLayer;

const DEFAULT_ALLOWED_ORIGINS: &[&str] = &[
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://oceanvn.sinhvatbienvietnam-web.workers.dev",
];

const CORS_PREFLIGHT_MAX_AGE_SECS: u64 = 3600;

/// Parses a comma-separated list of origins (trimming whitespace and trailing `/`),
/// falling back to `DEFAULT_ALLOWED_ORIGINS` when `raw` is unset or empty.
pub(crate) fn parse_allowed_origins(raw: Option<&str>) -> Vec<HeaderValue> {
    let mut parsed = Vec::new();
    let mut seen = Vec::new();

    if let Some(raw_value) = raw {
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

    if !parsed.is_empty() {
        return parsed;
    }

    DEFAULT_ALLOWED_ORIGINS
        .iter()
        .filter_map(|origin| HeaderValue::from_str(origin).ok())
        .collect()
}

pub fn build_cors_layer_from_env_value(raw: Option<&str>) -> CorsLayer {
    let origins = parse_allowed_origins(raw);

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

/// Builds the application CORS layer from `CORS_ALLOWED_ORIGINS` (comma-separated)
/// or defaults to localhost:3000 and the Cloudflare Workers frontend URL.
pub fn build_cors_layer() -> CorsLayer {
    let raw = std::env::var("CORS_ALLOWED_ORIGINS").ok();
    build_cors_layer_from_env_value(raw.as_deref())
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

    use super::{build_cors_layer_from_env_value, parse_allowed_origins};

    #[test]
    fn parses_origins_strips_trailing_slash_and_falls_back_to_defaults() {
        let defaults = parse_allowed_origins(None);
        assert_eq!(
            defaults,
            vec![
                HeaderValue::from_static("http://localhost:3000"),
                HeaderValue::from_static("http://127.0.0.1:3000"),
                HeaderValue::from_static("https://oceanvn.sinhvatbienvietnam-web.workers.dev"),
            ]
        );

        let blank_fallback = parse_allowed_origins(Some("   ,  "));
        assert_eq!(blank_fallback, defaults);

        let custom = parse_allowed_origins(Some(
            " http://localhost:3000/ , https://oceanvn.vn/ , https://oceanvn.vn ",
        ));
        assert_eq!(
            custom,
            vec![
                HeaderValue::from_static("http://localhost:3000"),
                HeaderValue::from_static("https://oceanvn.vn"),
            ]
        );
    }

    #[tokio::test]
    async fn allows_preflight_and_credentials_for_configured_origins_only() {
        let app = Router::new()
            .route("/auth/me", get(|| async { StatusCode::OK }))
            .layer(build_cors_layer_from_env_value(Some(
                "http://localhost:3000,https://oceanvn.sinhvatbienvietnam-web.workers.dev/",
            )));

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
    }
}
