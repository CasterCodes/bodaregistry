use serde::{Deserialize, Serialize};

/// A monetary amount in **whole Kenyan shillings (KES)**.
///
/// Storage and IPC use integers only. Formatting (e.g. `KES 1,500`) belongs to the UI/report layer
/// and must never change the stored value. If minor units are ever required, add a documented
/// migration rather than switching representations silently.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Money {
    pub amount_kes: i64,
}

impl Money {
    pub const ZERO: Self = Self { amount_kes: 0 };

    pub const fn kes(amount_kes: i64) -> Self {
        Self { amount_kes }
    }

    pub const fn amount_kes(self) -> i64 {
        self.amount_kes
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stores_whole_shillings() {
        assert_eq!(Money::kes(1_500).amount_kes(), 1_500);
        assert_eq!(Money::ZERO.amount_kes(), 0);
    }

    #[test]
    fn serializes_as_camel_case_integer() {
        let value = serde_json::to_value(Money::kes(1_500)).unwrap();
        assert_eq!(value, serde_json::json!({ "amountKes": 1_500 }));
    }
}
