/// Returns true when a value is empty after trimming.
pub fn is_blank(value: &str) -> bool {
    value.trim().is_empty()
}

/// Trims and collapses internal whitespace for display names.
pub fn normalize_name(value: &str) -> String {
    value.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blank_detection_ignores_whitespace() {
        assert!(is_blank("   "));
        assert!(!is_blank(" Kamau "));
    }

    #[test]
    fn names_are_trimmed_and_collapsed() {
        assert_eq!(normalize_name("  John   Kamau "), "John Kamau");
    }
}
