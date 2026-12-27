use std::{
    collections::HashMap,
    net::{IpAddr, SocketAddr},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    Json,
    extract::{ConnectInfo, Request, State},
    http::{HeaderMap, HeaderValue, Method, StatusCode, header::RETRY_AFTER},
    middleware::Next,
    response::{IntoResponse, Response},
};
use serde_json::json;

const WINDOW_DURATION: Duration = Duration::from_secs(60);
const SWEEP_INTERVAL: Duration = Duration::from_secs(60);
const MAX_TRACKED_KEYS: usize = 20_000;

const RATE_LIMIT_MESSAGE: &str = "Too many requests. Please slow down and try again shortly.";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum RateLimitBucket {
    AuthSensitive,
    SpeciesDetail,
    SpeciesMap,
    PublicRead,
    Admin,
    Default,
}

impl RateLimitBucket {
    pub fn max_requests(self) -> u32 {
        match self {
            Self::AuthSensitive => 12,
            Self::SpeciesDetail => 30,
            Self::SpeciesMap => 15,
            Self::PublicRead => 90,
            Self::Admin => 240,
            Self::Default => 120,
        }
    }
}

#[derive(Debug, Clone, Copy)]
struct WindowEntry {
    count: u32,
    window_start: Instant,
}

struct LimiterStore {
    entries: HashMap<(RateLimitBucket, String), WindowEntry>,
    last_sweep: Instant,
}

#[derive(Clone)]
pub struct RateLimiterConfig {
    pub enabled: bool,
    pub trust_cf_connecting_ip: bool,
    pub window: Duration,
    pub max_tracked_keys: usize,
}

impl Default for RateLimiterConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            trust_cf_connecting_ip: false,
            window: WINDOW_DURATION,
            max_tracked_keys: MAX_TRACKED_KEYS,
        }
    }
}

impl RateLimiterConfig {
    pub fn from_env() -> Self {
        let enabled = parse_bool_env(std::env::var("RATE_LIMIT_ENABLED").ok().as_deref(), true);
        let trust_cf_connecting_ip = parse_bool_env(
            std::env::var("RATE_LIMIT_TRUST_CF_HEADER").ok().as_deref(),
            false,
        );

        Self {
            enabled,
            trust_cf_connecting_ip,
            window: WINDOW_DURATION,
            max_tracked_keys: MAX_TRACKED_KEYS,
        }
    }
}

#[derive(Clone)]
pub struct RateLimiter {
    config: RateLimiterConfig,
    store: Arc<Mutex<LimiterStore>>,
}

impl RateLimiter {
    pub fn new(config: RateLimiterConfig) -> Self {
        Self {
            config,
            store: Arc::new(Mutex::new(LimiterStore {
                entries: HashMap::new(),
                last_sweep: Instant::now(),
            })),
        }
    }

    pub fn from_env() -> Self {
        Self::new(RateLimiterConfig::from_env())
    }

    /// Returns `Ok(())` if the request is allowed, or `Err(retry_after_secs)` when limited.
    pub fn check(&self, bucket: RateLimitBucket, client_ip: &str, now: Instant) -> Result<(), u64> {
        if !self.config.enabled {
            return Ok(());
        }

        let max_requests = bucket.max_requests();
        let window = self.config.window;
        let Ok(mut store) = self.store.lock() else {
            return Ok(());
        };

        if now.saturating_duration_since(store.last_sweep) >= SWEEP_INTERVAL
            || store.entries.len() >= self.config.max_tracked_keys
        {
            store
                .entries
                .retain(|_, entry| now.saturating_duration_since(entry.window_start) < window);
            store.last_sweep = now;
        }

        let key = (bucket, client_ip.to_string());
        if let Some(entry) = store.entries.get_mut(&key) {
            let elapsed = now.saturating_duration_since(entry.window_start);
            if elapsed >= window {
                entry.count = 1;
                entry.window_start = now;
                return Ok(());
            }

            if entry.count >= max_requests {
                let remaining = window.saturating_sub(elapsed);
                return Err(remaining.as_secs().max(1));
            }

            entry.count += 1;
            return Ok(());
        }

        if store.entries.len() >= self.config.max_tracked_keys {
            return Err(5);
        }

        store.entries.insert(
            key,
            WindowEntry {
                count: 1,
                window_start: now,
            },
        );
        Ok(())
    }
}

pub(crate) fn parse_bool_env(raw: Option<&str>, default: bool) -> bool {
    let Some(value) = raw else {
        return default;
    };

    match value.trim().to_ascii_lowercase().as_str() {
        "1" | "true" | "yes" | "on" => true,
        "0" | "false" | "no" | "off" => false,
        _ => default,
    }
}

fn parse_ip_candidate(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }

    if let Ok(ip) = trimmed.parse::<IpAddr>() {
        return Some(ip.to_string());
    }

    if let Some(after_bracket) = trimmed.strip_prefix('[')
        && let Some((ip_part, port_part)) = after_bracket.split_once("]:")
        && port_part.parse::<u16>().is_ok()
        && let Ok(ip) = ip_part.parse::<IpAddr>()
    {
        return Some(ip.to_string());
    }

    if let Some((ip_part, port_part)) = trimmed.rsplit_once(':')
        && !ip_part.contains(':')
        && port_part.parse::<u16>().is_ok()
        && let Ok(ip) = ip_part.parse::<IpAddr>()
    {
        return Some(ip.to_string());
    }

    None
}

/// Extracts the client IP safely for rate limiting.
///
/// - When `trust_cf_connecting_ip` is enabled (API proxied behind Cloudflare), reads
///   `CF-Connecting-IP` first.
/// - Otherwise uses the **last** valid entry of `X-Forwarded-For` so clients cannot bypass
///   limits by prepending spoofed IPs before the reverse proxy appends the real address.
/// - Falls back to `X-Real-IP`, then TCP `ConnectInfo<SocketAddr>`.
pub fn extract_client_ip_for_rate_limit(
    headers: &HeaderMap,
    connect_ip: Option<IpAddr>,
    trust_cf_connecting_ip: bool,
) -> String {
    if trust_cf_connecting_ip
        && let Some(cf_ip) = headers
            .get("cf-connecting-ip")
            .and_then(|v| v.to_str().ok())
            .and_then(parse_ip_candidate)
    {
        return cf_ip;
    }

    if let Some(forwarded) = headers.get("x-forwarded-for").and_then(|v| v.to_str().ok())
        && let Some(ip) = forwarded
            .split(',')
            .rev()
            .find_map(parse_ip_candidate)
    {
        return ip;
    }

    if let Some(real_ip) = headers
        .get("x-real-ip")
        .and_then(|v| v.to_str().ok())
        .and_then(parse_ip_candidate)
    {
        return real_ip;
    }

    connect_ip
        .map(|ip| ip.to_string())
        .unwrap_or_else(|| "unknown".to_string())
}

pub fn classify_request_bucket(method: &Method, path: &str) -> RateLimitBucket {
    let trimmed = path.trim_end_matches('/');
    let normalized = if trimmed.is_empty() { "/" } else { trimmed };

    if matches!(
        normalized,
        "/auth/admin/login"
            | "/auth/verify-email"
            | "/auth/resend-verification"
            | "/auth/forgot-password"
            | "/auth/reset-password"
    ) {
        return RateLimitBucket::AuthSensitive;
    }

    if normalized.starts_with("/admin/") || normalized == "/admin" {
        return RateLimitBucket::Admin;
    }

    if *method == Method::GET || *method == Method::HEAD {
        if normalized == "/species/map" {
            return RateLimitBucket::SpeciesMap;
        }

        if let Some(rest) = normalized.strip_prefix("/species/")
            && !rest.is_empty()
            && !matches!(rest, "summary" | "groups" | "threatened-levels")
        {
            return RateLimitBucket::SpeciesDetail;
        }

        if normalized == "/species"
            || normalized == "/species/summary"
            || normalized == "/species/groups"
            || normalized == "/species/threatened-levels"
            || normalized == "/posts"
            || normalized.starts_with("/posts/")
            || normalized == "/documents"
            || normalized.starts_with("/documents/")
            || normalized == "/org"
            || normalized.starts_with("/org/")
        {
            return RateLimitBucket::PublicRead;
        }
    }

    RateLimitBucket::Default
}

pub async fn rate_limit_middleware(
    State(limiter): State<RateLimiter>,
    request: Request,
    next: Next,
) -> Response {
    if request.method() == Method::OPTIONS {
        return next.run(request).await;
    }

    let path = request.uri().path();
    let bucket = classify_request_bucket(request.method(), path);
    let connect_ip = request
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|info| info.0.ip());
    let client_ip = extract_client_ip_for_rate_limit(
        request.headers(),
        connect_ip,
        limiter.config.trust_cf_connecting_ip,
    );

    if let Err(retry_after_secs) = limiter.check(bucket, &client_ip, Instant::now()) {
        let mut response = (
            StatusCode::TOO_MANY_REQUESTS,
            Json(json!({ "message": RATE_LIMIT_MESSAGE })),
        )
            .into_response();
        if let Ok(value) = HeaderValue::from_str(&retry_after_secs.to_string()) {
            response.headers_mut().insert(RETRY_AFTER, value);
        }
        return response;
    }

    next.run(request).await
}

#[cfg(test)]
mod tests {
    use std::{
        net::{IpAddr, Ipv4Addr},
        time::{Duration, Instant},
    };

    use axum::{
        Router,
        body::Body,
        http::{HeaderMap, HeaderValue, Method, Request, StatusCode, header::RETRY_AFTER},
        middleware::from_fn_with_state,
        routing::get,
    };
    use tower::ServiceExt;

    use super::{
        RateLimitBucket, RateLimiter, RateLimiterConfig, classify_request_bucket,
        extract_client_ip_for_rate_limit, parse_bool_env, rate_limit_middleware,
    };

    #[test]
    fn parses_bool_env_with_default() {
        assert!(parse_bool_env(None, true));
        assert!(!parse_bool_env(None, false));
        assert!(parse_bool_env(Some("true"), false));
        assert!(parse_bool_env(Some("1"), false));
        assert!(!parse_bool_env(Some("false"), true));
        assert!(!parse_bool_env(Some("0"), true));
        assert!(parse_bool_env(Some("invalid"), true));
    }

    #[test]
    fn classifies_routes_into_expected_buckets() {
        assert_eq!(
            classify_request_bucket(&Method::POST, "/auth/admin/login"),
            RateLimitBucket::AuthSensitive
        );
        assert_eq!(
            classify_request_bucket(&Method::POST, "/auth/forgot-password/"),
            RateLimitBucket::AuthSensitive
        );
        assert_eq!(
            classify_request_bucket(&Method::GET, "/species/map"),
            RateLimitBucket::SpeciesMap
        );
        assert_eq!(
            classify_request_bucket(&Method::GET, "/species/abc-123"),
            RateLimitBucket::SpeciesDetail
        );
        assert_eq!(
            classify_request_bucket(&Method::GET, "/species/groups"),
            RateLimitBucket::PublicRead
        );
        assert_eq!(
            classify_request_bucket(&Method::GET, "/species"),
            RateLimitBucket::PublicRead
        );
        assert_eq!(
            classify_request_bucket(&Method::POST, "/admin/species/bulk"),
            RateLimitBucket::Admin
        );
        assert_eq!(
            classify_request_bucket(&Method::GET, "/auth/me"),
            RateLimitBucket::Default
        );
    }

    #[test]
    fn extracts_ip_safely_against_spoofed_xff() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "x-forwarded-for",
            HeaderValue::from_static("1.2.3.4, 203.0.113.9"),
        );
        headers.insert("cf-connecting-ip", HeaderValue::from_static("198.51.100.7"));

        let fallback = Some(IpAddr::V4(Ipv4Addr::new(127, 0, 0, 1)));
        assert_eq!(
            extract_client_ip_for_rate_limit(&headers, fallback, false),
            "203.0.113.9"
        );
        assert_eq!(
            extract_client_ip_for_rate_limit(&headers, fallback, true),
            "198.51.100.7"
        );
        assert_eq!(
            extract_client_ip_for_rate_limit(&HeaderMap::new(), fallback, false),
            "127.0.0.1"
        );
    }

    #[test]
    fn enforces_limit_and_resets_after_window() {
        let limiter = RateLimiter::new(RateLimiterConfig {
            enabled: true,
            trust_cf_connecting_ip: false,
            window: Duration::from_secs(60),
            max_tracked_keys: 100,
        });
        let start = Instant::now();

        for _ in 0..RateLimitBucket::AuthSensitive.max_requests() {
            assert!(
                limiter
                    .check(RateLimitBucket::AuthSensitive, "198.51.100.1", start)
                    .is_ok()
            );
        }

        let err = limiter
            .check(
                RateLimitBucket::AuthSensitive,
                "198.51.100.1",
                start + Duration::from_secs(10),
            )
            .unwrap_err();
        assert!(err >= 49);

        // Separate IP is unaffected
        assert!(
            limiter
                .check(RateLimitBucket::AuthSensitive, "198.51.100.2", start)
                .is_ok()
        );

        // Resets after window elapses
        assert!(
            limiter
                .check(
                    RateLimitBucket::AuthSensitive,
                    "198.51.100.1",
                    start + Duration::from_secs(61),
                )
                .is_ok()
        );
    }

    #[tokio::test]
    async fn middleware_returns_429_with_retry_after_header() {
        let limiter = RateLimiter::new(RateLimiterConfig::default());
        let app = Router::new()
            .route("/species/map", get(|| async { StatusCode::OK }))
            .layer(from_fn_with_state(limiter, rate_limit_middleware));

        for _ in 0..RateLimitBucket::SpeciesMap.max_requests() {
            let res = app
                .clone()
                .oneshot(
                    Request::builder()
                        .uri("/species/map")
                        .header("x-forwarded-for", "203.0.113.55")
                        .body(Body::empty())
                        .unwrap(),
                )
                .await
                .unwrap();
            assert_eq!(res.status(), StatusCode::OK);
        }

        let blocked = app
            .oneshot(
                Request::builder()
                    .uri("/species/map")
                    .header("x-forwarded-for", "203.0.113.55")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        assert_eq!(blocked.status(), StatusCode::TOO_MANY_REQUESTS);
        assert!(blocked.headers().get(RETRY_AFTER).is_some());
    }
}
