use axum::{Extension, Json, extract::State, http::StatusCode, response::IntoResponse};
use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::PgPool;

use super::repository;
use crate::modules::auth::AccessIdentity;

#[derive(Default, Serialize)]
struct CreditBalanceResponse {
    available_credits: i32,
    reserved_credits: i32,
    expires_at: Option<DateTime<Utc>>,
}

/// Returns the signed-in account's spendable balance and its expiry.
pub(super) async fn balance(
    State(pool): State<PgPool>,
    Extension(identity): Extension<AccessIdentity>,
) -> Result<impl IntoResponse, (StatusCode, Json<serde_json::Value>)> {
    let balance = repository::find_active_credit_balance(&pool, identity.account_id())
        .await
        .map_err(|_| {
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(serde_json::json!({ "error": "sms_credit_balance_unavailable" })),
            )
        })?;
    Ok(Json(
        balance
            .map(|balance| CreditBalanceResponse {
                available_credits: balance.available_credits,
                reserved_credits: balance.reserved_credits,
                expires_at: Some(balance.expires_at),
            })
            .unwrap_or_default(),
    ))
}
