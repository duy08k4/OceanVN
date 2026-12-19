use axum::{Json, http::StatusCode};
use serde_json::{Value, json};

fn bad_request(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::BAD_REQUEST, Json(json!({ "message": message })))
}

fn is_valid_calendar_date(year: u32, month: u32, day: u32) -> bool {
    if !(1..=12).contains(&month) || day < 1 {
        return false;
    }
    let is_leap = (year.is_multiple_of(4) && !year.is_multiple_of(100)) || year.is_multiple_of(400);
    let max_day = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if is_leap => 29,
        2 => 28,
        _ => return false,
    };
    day <= max_day
}

/// Validates and normalizes an optional ISO-8601 datetime (with timezone) or `YYYY-MM-DD` string.
pub fn parse_optional_timestamp(
    raw: Option<String>,
    label: &str,
) -> Result<Option<String>, (StatusCode, Json<Value>)> {
    let Some(val) = raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()) else {
        return Ok(None);
    };

    let err = || {
        bad_request(&format!(
            "{label} must be a valid ISO-8601 datetime with timezone (e.g. 2026-12-18T08:30:00+07:00) or YYYY-MM-DD"
        ))
    };

    if val.len() < 10 || !val.is_ascii() {
        return Err(err());
    }

    let bytes = val.as_bytes();
    if bytes[4] != b'-' || bytes[7] != b'-' {
        return Err(err());
    }

    let year: u32 = val[0..4].parse().map_err(|_| err())?;
    let month: u32 = val[5..7].parse().map_err(|_| err())?;
    let day: u32 = val[8..10].parse().map_err(|_| err())?;
    if !is_valid_calendar_date(year, month, day) {
        return Err(err());
    }

    if val.len() == 10 {
        return Ok(Some(format!("{val}T00:00:00Z")));
    }

    if val.len() < 20
        || !matches!(bytes[10], b'T' | b't' | b' ')
        || bytes[13] != b':'
        || bytes[16] != b':'
    {
        return Err(err());
    }

    let hour: u32 = val[11..13].parse().map_err(|_| err())?;
    let minute: u32 = val[14..16].parse().map_err(|_| err())?;
    let second: u32 = val[17..19].parse().map_err(|_| err())?;
    if hour > 23 || minute > 59 || second > 59 {
        return Err(err());
    }

    let mut rest = &val[19..];
    if let Some(after_dot) = rest.strip_prefix('.') {
        let frac_len = after_dot
            .bytes()
            .take_while(|b| b.is_ascii_digit())
            .count();
        if !(1..=9).contains(&frac_len) {
            return Err(err());
        }
        rest = &after_dot[frac_len..];
    }

    let tz_valid = if rest == "Z" || rest == "z" {
        true
    } else if rest.len() == 6
        && (rest.starts_with('+') || rest.starts_with('-'))
        && rest.as_bytes()[3] == b':'
    {
        match (rest[1..3].parse::<u32>(), rest[4..6].parse::<u32>()) {
            (Ok(tz_h), Ok(tz_m)) => tz_h <= 23 && tz_m <= 59,
            _ => false,
        }
    } else {
        false
    };

    if !tz_valid {
        return Err(err());
    }

    Ok(Some(val))
}
