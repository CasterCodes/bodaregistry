//! Locale-aware label maps for reports.
//!
//! Phase 11 implements `labels(locale: &str) -> ReportLabels` for `en` and `sw`, falling back to
//! English for unknown locales. Data values are never translated; only report labels are.
