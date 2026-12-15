pub const MIN_PASSWORD_LENGTH: usize = 8;
pub const MAX_PASSWORD_LENGTH: usize = 20;

/// Validates password format:
/// - Length between 8 and 20 characters
/// - At least 1 uppercase letter
/// - At least 1 digit
/// - At least 1 special character (ASCII punctuation, e.g. `!@#$%^&*...`)
pub fn validate_password(password: &str) -> bool {
    let mut char_count = 0usize;
    let mut has_uppercase = false;
    let mut has_digit = false;
    let mut has_special = false;

    for ch in password.chars() {
        char_count += 1;
        if char_count > MAX_PASSWORD_LENGTH {
            return false;
        }

        if ch.is_uppercase() {
            has_uppercase = true;
        } else if ch.is_ascii_digit() {
            has_digit = true;
        } else if ch.is_ascii_punctuation() {
            has_special = true;
        }
    }

    char_count >= MIN_PASSWORD_LENGTH && has_uppercase && has_digit && has_special
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn valid_passwords() {
        assert!(validate_password("Abc123!@")); // 8 chars (lower bound)
        assert!(validate_password("OceanVN@2026_Secure!")); // 20 chars (upper bound)
    }

    #[test]
    fn too_short_password() {
        assert!(!validate_password("Ab1!xyz"));
    }

    #[test]
    fn too_long_password() {
        assert!(!validate_password("Abcdefgh1234567890!@#"));
    }

    #[test]
    fn missing_uppercase() {
        assert!(!validate_password("abc123!@"));
    }

    #[test]
    fn missing_digit() {
        assert!(!validate_password("Abcdef!@"));
    }

    #[test]
    fn missing_special_char() {
        assert!(!validate_password("Abc12345"));
        // Whitespace should not count as a special character
        assert!(!validate_password("Abc 1234"));
    }
}
