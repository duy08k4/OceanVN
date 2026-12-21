use std::{sync::OnceLock, time::Duration};

use serde::{Deserialize, Serialize};

use crate::config::r#enum::AuthTokenPurpose;

const DEFAULT_SENDER_NAME: &str = "SVBVN - Sinh vật biển Việt Nam";
const MAIL_RELAY_TIMEOUT_SECS: u64 = 15;

static HTTP_CLIENT: OnceLock<Result<reqwest::Client, String>> = OnceLock::new();

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MailRelayConfig {
    pub relay_url: String,
    pub relay_secret: String,
    pub sender_name: String,
}

impl MailRelayConfig {
    pub fn from_values(
        relay_url: Option<&str>,
        relay_secret: Option<&str>,
        sender_name: Option<&str>,
    ) -> Result<Option<Self>, String> {
        let url = clean_non_empty(relay_url);
        let secret = clean_non_empty(relay_secret);

        match (url, secret) {
            (None, None) => Ok(None),
            (Some(_), None) | (None, Some(_)) => Err(
                "Incomplete mail relay configuration: set both MAIL_RELAY_URL and MAIL_RELAY_SECRET"
                    .to_string(),
            ),
            (Some(relay_url), Some(relay_secret)) => {
                if !is_allowed_relay_url(&relay_url) {
                    return Err(
                        "Invalid MAIL_RELAY_URL: must start with https:// (or http://localhost / http://127.0.0.1 for local testing)"
                            .to_string(),
                    );
                }

                let resolved_sender =
                    clean_non_empty(sender_name).unwrap_or_else(|| DEFAULT_SENDER_NAME.to_string());

                Ok(Some(Self {
                    relay_url,
                    relay_secret,
                    sender_name: resolved_sender,
                }))
            }
        }
    }

    pub fn from_env() -> Result<Option<Self>, String> {
        let relay_url = std::env::var("MAIL_RELAY_URL").ok();
        let relay_secret = std::env::var("MAIL_RELAY_SECRET").ok();
        let sender_name = std::env::var("MAIL_SENDER_NAME").ok();

        Self::from_values(
            relay_url.as_deref(),
            relay_secret.as_deref(),
            sender_name.as_deref(),
        )
    }
}

pub struct MailMessage<'a> {
    pub to: &'a str,
    pub subject: &'a str,
    pub text: &'a str,
    pub html: Option<&'a str>,
    pub sender_name: Option<&'a str>,
    pub reply_to: Option<&'a str>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RelayMailPayload<'a> {
    to: &'a str,
    subject: &'a str,
    text: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    html: Option<&'a str>,
    sender_name: &'a str,
    #[serde(skip_serializing_if = "Option::is_none")]
    reply_to: Option<&'a str>,
}

#[derive(Deserialize)]
struct RelayMailResponse {
    ok: Option<bool>,
    message: Option<String>,
}

fn clean_non_empty(raw: Option<&str>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn is_allowed_relay_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    lower.starts_with("https://")
        || lower.starts_with("http://localhost:")
        || lower.starts_with("http://localhost/")
        || lower.starts_with("http://127.0.0.1:")
        || lower.starts_with("http://127.0.0.1/")
}

fn get_http_client() -> Result<&'static reqwest::Client, String> {
    HTTP_CLIENT
        .get_or_init(|| {
            reqwest::Client::builder()
                .timeout(Duration::from_secs(MAIL_RELAY_TIMEOUT_SECS))
                .build()
                .map_err(|e| format!("Failed to initialize mail HTTP client: {e}"))
        })
        .as_ref()
        .map_err(Clone::clone)
}

pub async fn send_mail(config: &MailRelayConfig, msg: &MailMessage<'_>) -> Result<(), String> {
    let client = get_http_client()?;
    let payload = RelayMailPayload {
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
        sender_name: msg.sender_name.unwrap_or(&config.sender_name),
        reply_to: msg.reply_to,
    };

    let response = client
        .post(&config.relay_url)
        .bearer_auth(&config.relay_secret)
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Failed to call mail relay: {e}"))?;

    let status = response.status();
    let body_text = response
        .text()
        .await
        .map_err(|e| format!("Failed to read mail relay response: {e}"))?;

    let parsed = serde_json::from_str::<RelayMailResponse>(&body_text).ok();

    if !status.is_success() {
        let reason = parsed
            .and_then(|r| r.message)
            .unwrap_or_else(|| body_text.chars().take(200).collect());
        return Err(format!("Mail relay returned HTTP {status}: {reason}"));
    }

    if let Some(resp) = parsed
        && resp.ok == Some(false)
    {
        return Err(resp
            .message
            .unwrap_or_else(|| "Mail relay rejected request".to_string()));
    }

    Ok(())
}

fn escape_html(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(ch),
        }
    }
    out
}

pub fn build_verification_otp_email(
    recipient: &str,
    purpose: AuthTokenPurpose,
    otp: &str,
) -> (String, String, String) {
    let (subject, heading, intro, footer_note) = match purpose {
        AuthTokenPurpose::EmailVerification => (
            "[SVBVN] Mã OTP xác thực tài khoản quản trị",
            "Xác thực email tài khoản SVBVN",
            "Quản trị viên đã khởi tạo hoặc yêu cầu gửi lại mã xác thực cho tài khoản của bạn. Vui lòng nhập mã OTP 6 chữ số dưới đây tại trang xác thực email để kích hoạt tài khoản:",
            "Sau khi xác thực thành công, bạn sẽ đăng nhập và được yêu cầu đổi mật khẩu mặc định ở lần đầu sử dụng.",
        ),
        AuthTokenPurpose::PasswordReset => (
            "[SVBVN] Mã OTP đặt lại mật khẩu",
            "Yêu cầu đặt lại mật khẩu SVBVN",
            "Hệ thống vừa nhận được yêu cầu đặt lại mật khẩu cho tài khoản gắn với email này. Vui lòng nhập mã OTP 6 chữ số dưới đây để tạo mật khẩu mới:",
            "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email và không chia sẻ mã OTP cho bất kỳ ai.",
        ),
        AuthTokenPurpose::PhoneVerification => (
            "[SVBVN] Mã OTP xác thực tài khoản",
            "Mã xác thực tài khoản SVBVN",
            "Vui lòng sử dụng mã OTP 6 chữ số dưới đây để hoàn tất bước xác thực:",
            "Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.",
        ),
    };

    let safe_recipient = escape_html(recipient);
    let safe_otp = escape_html(otp);

    let text = format!(
        "{heading}\n\nXin chào ({recipient}),\n\n{intro}\n\nMã OTP: {otp}\nThời hạn hiệu lực: 15 phút.\n\n{footer_note}\n\n— Nhóm Sinh vật biển Việt Nam (SVBVN)"
    );

    let html = format!(
        r#"<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#f4f7fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <div style="background:#003b73;padding:18px 24px;color:#ffffff;">
      <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.85;">Sinh vật biển Việt Nam • SVBVN</div>
      <h1 style="margin:6px 0 0;font-size:18px;font-weight:700;">{heading}</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#334155;">
      <p style="margin:0 0 12px;">Xin chào <strong>{safe_recipient}</strong>,</p>
      <p style="margin:0 0 20px;">{intro}</p>
      <div style="margin:0 0 20px;padding:16px;border-radius:8px;background:#f8fafc;border:1px dashed #0b84c6;text-align:center;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin-bottom:6px;">Mã OTP (hiệu lực 15 phút)</div>
        <div style="font-family:'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#003b73;">{safe_otp}</div>
      </div>
      <p style="margin:0;font-size:13px;color:#475569;">{footer_note}</p>
    </div>
    <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      Email tự động từ cổng quản trị SVBVN. Vui lòng không chia sẻ mã xác thực cho người khác.
    </div>
  </div>
</body>
</html>"#
    );

    (subject.to_string(), text, html)
}

pub async fn send_verification_otp(
    config: &MailRelayConfig,
    recipient: &str,
    purpose: AuthTokenPurpose,
    otp: &str,
) -> Result<(), String> {
    let (subject, text, html) = build_verification_otp_email(recipient, purpose, otp);
    let msg = MailMessage {
        to: recipient,
        subject: &subject,
        text: &text,
        html: Some(&html),
        sender_name: None,
        reply_to: None,
    };

    send_mail(config, &msg).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn config_handles_unset_partial_and_valid_values() {
        assert_eq!(MailRelayConfig::from_values(None, None, None), Ok(None));
        assert_eq!(
            MailRelayConfig::from_values(Some("  "), Some(""), None),
            Ok(None)
        );

        assert!(
            MailRelayConfig::from_values(
                Some("https://example.workers.dev/api/internal/mail"),
                None,
                None
            )
            .is_err()
        );
        assert!(MailRelayConfig::from_values(None, Some("secret"), None).is_err());
        assert!(
            MailRelayConfig::from_values(
                Some("http://insecure.example.com/api/internal/mail"),
                Some("secret"),
                None
            )
            .is_err()
        );

        let local = MailRelayConfig::from_values(
            Some(" http://localhost:3000/api/internal/mail "),
            Some(" my-secret "),
            None,
        )
        .unwrap()
        .unwrap();
        assert_eq!(local.relay_url, "http://localhost:3000/api/internal/mail");
        assert_eq!(local.relay_secret, "my-secret");
        assert_eq!(local.sender_name, DEFAULT_SENDER_NAME);

        let prod = MailRelayConfig::from_values(
            Some("https://mail-relay.example.com/api/internal/mail"),
            Some("relay-key"),
            Some("SVBVN Admin"),
        )
        .unwrap()
        .unwrap();
        assert_eq!(prod.sender_name, "SVBVN Admin");
    }

    #[test]
    fn builds_verification_and_reset_email_templates_safely() {
        let (subject, text, html) = build_verification_otp_email(
            "user+test@example.com",
            AuthTokenPurpose::EmailVerification,
            "123456",
        );
        assert!(subject.contains("xác thực"));
        assert!(text.contains("123456"));
        assert!(html.contains("123456"));
        assert!(html.contains("user+test@example.com"));

        let (reset_subject, reset_text, reset_html) = build_verification_otp_email(
            "<script>@example.com",
            AuthTokenPurpose::PasswordReset,
            "654321",
        );
        assert!(reset_subject.contains("đặt lại mật khẩu"));
        assert!(reset_text.contains("654321"));
        assert!(reset_html.contains("654321"));
        assert!(!reset_html.contains("<script>"));
        assert!(reset_html.contains("&lt;script&gt;@example.com"));
    }
}
