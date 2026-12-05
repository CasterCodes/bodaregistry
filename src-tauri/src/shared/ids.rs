use uuid::Uuid;

/// Generates the canonical UUID v4 TEXT id used by SQLite rows and IPC payloads.
pub fn new_id() -> String {
    Uuid::new_v4().to_string()
}

/// Parses a UUID received from a client or read from the database.
pub fn parse_id(id: &str) -> Result<Uuid, uuid::Error> {
    Uuid::parse_str(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_id_is_a_parseable_uuid() {
        let id = new_id();
        assert_eq!(id.len(), 36);
        assert!(parse_id(&id).is_ok());
    }
}
