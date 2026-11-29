use std::num::NonZeroU32;

use axum::{
    Extension, Json,
    extract::{Path, Query, State, rejection::QueryRejection},
    http::{StatusCode, header::CACHE_CONTROL},
    response::{IntoResponse, Response},
};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use uuid::Uuid;

use super::{
    phone::compact_phone,
    repository::{self, AccountLock, DeleteJob},
};
use crate::modules::auth::AccessIdentity;

/// Fixed page size used by the Messages list.
pub(super) const JOBS_PER_PAGE: i64 = 10;

/// Statuses shown to the account owner, including expiry derived at read time.
#[derive(Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum JobStatus {
    Queued,
    Sending,
    Sent,
    Failed,
    Partial,
    Unknown,
    Expired,
}

/// Supported orders for Messages table headers.
#[derive(Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "snake_case")]
pub(super) enum JobSort {
    #[default]
    Newest,
    RecipientAsc,
    RecipientDesc,
    ScheduledAtAsc,
    ScheduledAtDesc,
}

/// URL parameters for an account-scoped page of jobs.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct JobListRequest {
    page: Option<NonZeroU32>,
    q: Option<String>,
    status: Option<JobStatus>,
    prefix: Option<String>,
    #[serde(default)]
    sort: JobSort,
}

/// Validated filters and offset for one page.
pub(super) struct JobList {
    pub(super) search: Option<JobSearch>,
    pub(super) status: Option<JobStatus>,
    pub(super) prefix: Option<String>,
    pub(super) sort: JobSort,
    pub(super) offset: i64,
}

pub(super) struct JobSearch {
    pub(super) pattern: String,
    pub(super) phone: Option<String>,
}

#[derive(Deserialize, Serialize)]
struct JobRecipient {
    phone: String,
    name: Option<String>,
}

/// A job projected for Messages, without gateway assignment details.
#[derive(Deserialize, Serialize)]
pub(super) struct ListedJob {
    id: String,
    recipient: JobRecipient,
    message: String,
    send_at: String,
    status: JobStatus,
}

/// Exact total and requested rows from the same database snapshot.
#[derive(Serialize)]
pub(super) struct JobListResponse {
    page: u32,
    total: i64,
    jobs: Vec<ListedJob>,
}

/// Failures from the Messages read endpoint.
pub(super) enum JobListRejection {
    InvalidQuery,
    Unavailable,
}

impl IntoResponse for JobListRejection {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::InvalidQuery => (StatusCode::BAD_REQUEST, "invalid_sms_jobs_query"),
            Self::Unavailable => (StatusCode::SERVICE_UNAVAILABLE, "sms_jobs_unavailable"),
        };
        (status, Json(serde_json::json!({ "error": error }))).into_response()
    }
}

/// Lists jobs owned by the account verified by the access middleware.
pub(super) async fn list(
    State(pool): State<PgPool>,
    Extension(identity): Extension<AccessIdentity>,
    query: Result<Query<JobListRequest>, QueryRejection>,
) -> Result<impl IntoResponse, JobListRejection> {
    let Query(input) = query.map_err(|_| JobListRejection::InvalidQuery)?;
    let page = input.page.map_or(1, NonZeroU32::get);
    let search = input.q.as_deref().map(str::trim).filter(|q| !q.is_empty());
    if search.is_some_and(|q| q.contains('\0') || q.chars().count() > 1_000)
        || input
            .prefix
            .as_deref()
            .is_some_and(|prefix| !matches!(prefix.as_bytes(), [b'0', b'1', b'3'..=b'9']))
    {
        return Err(JobListRejection::InvalidQuery);
    }

    let options = JobList {
        search: search.map(|text| JobSearch {
            pattern: substring_pattern(text),
            phone: phone_substring(text),
        }),
        status: input.status,
        prefix: input.prefix,
        sort: input.sort,
        offset: i64::from(page - 1) * JOBS_PER_PAGE,
    };
    let (total, jobs) = repository::list_jobs(&pool, identity.account_id(), &options)
        .await
        .map_err(|_| JobListRejection::Unavailable)?;
    Ok((
        [(CACHE_CONTROL, "no-store")],
        Json(JobListResponse { page, total, jobs }),
    ))
}

pub(super) enum JobDeleteRejection {
    InvalidId,
    InactiveSession,
    NotFound,
    Sending,
    Unavailable,
}

impl From<sqlx::Error> for JobDeleteRejection {
    fn from(_: sqlx::Error) -> Self {
        Self::Unavailable
    }
}

impl IntoResponse for JobDeleteRejection {
    fn into_response(self) -> Response {
        let (status, error) = match self {
            Self::InvalidId => (StatusCode::BAD_REQUEST, "invalid_sms_job_id"),
            Self::InactiveSession => (StatusCode::UNAUTHORIZED, "sms_session_inactive"),
            Self::NotFound => (StatusCode::NOT_FOUND, "sms_job_not_found"),
            Self::Sending => (StatusCode::CONFLICT, "sms_job_sending"),
            Self::Unavailable => (
                StatusCode::SERVICE_UNAVAILABLE,
                "sms_job_delete_unavailable",
            ),
        };
        (status, Json(serde_json::json!({ "error": error }))).into_response()
    }
}

/// Permanently removes an owned job while the gateway is not sending it.
pub(super) async fn delete(
    State(pool): State<PgPool>,
    Extension(identity): Extension<AccessIdentity>,
    Path(job_id): Path<String>,
) -> Result<StatusCode, JobDeleteRejection> {
    let job_id = Uuid::parse_str(&job_id).map_err(|_| JobDeleteRejection::InvalidId)?;
    let mut tx = pool.begin().await?;
    if !repository::lock_active_session(&mut tx, identity, AccountLock::KeyShare).await? {
        return Err(JobDeleteRejection::InactiveSession);
    }

    match repository::delete_job(&mut tx, identity.account_id(), job_id).await? {
        DeleteJob::DeletedQueued => repository::notify_jobs_changed(&mut tx).await?,
        DeleteJob::Deleted => {}
        DeleteJob::NotFound => return Err(JobDeleteRejection::NotFound),
        DeleteJob::Sending => return Err(JobDeleteRejection::Sending),
    }
    tx.commit().await?;

    Ok(StatusCode::NO_CONTENT)
}

fn substring_pattern(search: &str) -> String {
    let mut pattern = String::with_capacity(search.len() + 2);
    pattern.push('%');
    for ch in search.chars() {
        if matches!(ch, '%' | '_' | '!') {
            pattern.push('!');
        }
        pattern.push(ch);
    }
    pattern.push('%');
    pattern
}

fn phone_substring(search: &str) -> Option<String> {
    let mut phone = compact_phone(search);
    let digits = phone.strip_prefix('+').unwrap_or(&phone);
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    if phone.starts_with("8801") {
        phone.insert(0, '+');
    }
    Some(phone)
}
