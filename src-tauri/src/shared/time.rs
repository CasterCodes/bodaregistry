use time::format_description::well_known::Rfc3339;
use time::OffsetDateTime;

/// Current UTC instant formatted as RFC 3339 for SQLite TEXT columns and IPC.
pub fn now_rfc3339() -> String {
    OffsetDateTime::now_utc()
        .format(&Rfc3339)
        .expect("UTC timestamps always format as RFC 3339")
}

/// Formats a timestamp consistently for storage and IPC.
pub fn to_rfc3339(value: OffsetDateTime) -> Result<String, time::error::Format> {
    value.format(&Rfc3339)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn now_is_parseable_rfc3339() {
        assert!(OffsetDateTime::parse(&now_rfc3339(), &Rfc3339).is_ok());
    }
}
