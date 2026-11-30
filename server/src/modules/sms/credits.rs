use axum::{Extension, Json, extract::State, http::StatusCode, response::IntoResponse};
use chrono::{DateTime, Utc};
use serde::Serialize;
use sqlx::PgPool;

use super::repository;
use crate::modules::auth::AccessIdentity;

#[derive(Serialize)]
struct CreditBalanceResponse {
    available_credits: i32,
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
    let (available_credits, expires_at) =
        balance.map_or((0, None), |(_, credits, expiry)| (credits, Some(expiry)));

    Ok(Json(CreditBalanceResponse {
        available_credits,
        expires_at,
    }))
}
