use serde::{Deserialize, Serialize};

/// Standard list request accepted by every `list_*` command.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListParams {
    #[serde(default = "default_page")]
    pub page: i64,
    #[serde(default = "default_page_size")]
    pub page_size: i64,
    pub search: Option<String>,
    pub stage_id: Option<String>,
    pub status: Option<String>,
    pub sort_by: Option<String>,
    pub sort_dir: Option<SortDir>,
}

fn default_page() -> i64 {
    1
}

fn default_page_size() -> i64 {
    20
}

impl ListParams {
    pub fn normalized_page(&self) -> i64 {
        self.page.max(1)
    }

    pub fn normalized_page_size(&self) -> i64 {
        self.page_size.clamp(1, 100)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum SortDir {
    Asc,
    Desc,
}

/// Standard list response returned by every `list_*` command.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page<T> {
    items: Vec<T>,
    total: i64,
    page: i64,
    page_size: i64,
}

impl<T> Page<T> {
    pub fn new(items: Vec<T>, total: i64, page: i64, page_size: i64) -> Self {
        Self {
            items,
            total,
            page,
            page_size,
        }
    }

    pub fn items(&self) -> &[T] {
        &self.items
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_and_clamps_pagination() {
        let params: ListParams = serde_json::from_value(serde_json::json!({})).unwrap();
        assert_eq!(params.normalized_page(), 1);
        assert_eq!(params.normalized_page_size(), 20);

        let params: ListParams = serde_json::from_value(serde_json::json!({
            "page": 0,
            "pageSize": 500
        }))
        .unwrap();
        assert_eq!(params.normalized_page(), 1);
        assert_eq!(params.normalized_page_size(), 100);
    }

    #[test]
    fn page_serializes_as_camel_case() {
        let page = Page::new(vec!["rider"], 1, 1, 20);
        let value = serde_json::to_value(page).unwrap();
        assert_eq!(value["total"], 1);
        assert_eq!(value["pageSize"], 20);
        assert_eq!(value["items"], serde_json::json!(["rider"]));
    }
}
