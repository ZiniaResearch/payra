use chrono::{DateTime, Utc};

use super::encoding;

const MAX_SMS_PARTS: usize = 5;
const MIN_LEAD_MINUTES: i64 = 10;

pub(super) fn validate_message(message: &str) -> Result<(), &'static str> {
    if message.trim().is_empty() || message.contains('\0') {
        return Err("invalid_message");
    }
    if encoding::part_count(message) > MAX_SMS_PARTS {
        return Err("message_too_long");
    }
    Ok(())
}

/// Scheduling uses minute precision so the first available minute matches the picker.
pub(super) fn has_send_lead_time(send_at: DateTime<Utc>, now: DateTime<Utc>) -> bool {
    send_at.timestamp().div_euclid(60) >= now.timestamp().div_euclid(60) + MIN_LEAD_MINUTES
}
