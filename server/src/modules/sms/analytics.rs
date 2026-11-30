use axum::{
    Extension, Json,
    extract::{Query, State, rejection::QueryRejection},
    http::StatusCode,
};
use serde::Deserialize;
use serde_json::{Value, json};
use sqlx::PgPool;

use super::repository::{self, AnalyticsSummary};
use crate::modules::auth::AccessIdentity;

#[derive(Default, Deserialize)]
#[serde(rename_all = "snake_case")]
enum Period {
    Today,
    #[default]
    Week,
    Month,
}

impl Period {
    fn days(&self) -> i32 {
        match self {
            Self::Today => 1,
            Self::Week => 7,
            Self::Month => 30,
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct AnalyticsRequest {
    #[serde(default)]
    period: Period,
}

/// Reads daily job counts for the account attached by the access middleware.
pub(super) async fn summary(
    State(pool): State<PgPool>,
    Extension(identity): Extension<AccessIdentity>,
    query: Result<Query<AnalyticsRequest>, QueryRejection>,
) -> Result<Json<AnalyticsSummary>, (StatusCode, Json<Value>)> {
    let Query(request) = query.map_err(|_| {
        (
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "invalid_sms_analytics_query" })),
        )
    })?;

    let summary =
        repository::analytics_summary(&pool, identity.account_id(), request.period.days())
            .await
            .map_err(|error| {
                eprintln!("SMS analytics query failed: {error}");
                (
                    StatusCode::SERVICE_UNAVAILABLE,
                    Json(json!({ "error": "sms_analytics_unavailable" })),
                )
            })?;
    Ok(Json(summary))
}
