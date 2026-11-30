use std::time::Duration;

use chrono::{DateTime, Utc};
use sqlx::{PgPool, postgres::PgListener};
use tokio::{
    sync::watch,
    time::{Instant, sleep},
};

const JOBS_CHANGED_CHANNEL: &str = "sms_jobs_changed";
const RETRY_DELAY: Duration = Duration::from_secs(2);

struct QueueTimer {
    check_at: DateTime<Utc>,
    deadline: Instant,
}

impl QueueTimer {
    fn at(check_at: DateTime<Utc>, checked_at: DateTime<Utc>) -> Self {
        // Derive the delay from PostgreSQL's clock even on a separate worker host.
        Self {
            check_at,
            deadline: Instant::now() + (check_at - checked_at).to_std().unwrap_or_default(),
        }
    }
}

pub(super) async fn run(pool: &PgPool) -> Result<(), watch::error::RecvError> {
    // A watch signal coalesces changes because each check reads the current queue.
    let (wake, changes) = watch::channel(());
    let expiry_changes = changes.clone();
    tokio::select! {
        () = listen(pool, wake) => Ok(()),
        result = run_timer(pool, changes, "send", check_sends) => result,
        result = run_timer(pool, expiry_changes, "expiry", check_expiry) => result,
    }
}

async fn listen(pool: &PgPool, wake: watch::Sender<()>) {
    loop {
        if let Err(error) = listen_for_changes(pool, &wake).await {
            eprintln!("SMS scheduler listener error: {error}. Retrying.");
        }
        sleep(RETRY_DELAY).await;
    }
}

async fn listen_for_changes(pool: &PgPool, wake: &watch::Sender<()>) -> Result<(), sqlx::Error> {
    let mut listener = PgListener::connect_with(pool).await?;
    listener.listen(JOBS_CHANGED_CHANNEL).await?;
    println!("SMS scheduler listening for {JOBS_CHANGED_CHANNEL}.");
    wake.send_replace(());

    loop {
        // SQLx restores LISTEN before returning None on a successful reconnect.
        if listener.try_recv().await?.is_none() {
            println!("SMS scheduler listener reconnected. Rechecking the queue.");
        }
        wake.send_replace(());
    }
}

async fn run_timer(
    pool: &PgPool,
    mut changes: watch::Receiver<()>,
    task: &str,
    check: impl AsyncFn(&PgPool) -> Result<Option<QueueTimer>, sqlx::Error>,
) -> Result<(), watch::error::RecvError> {
    changes.changed().await?;
    let timer = sleep(Duration::ZERO);
    tokio::pin!(timer);
    let mut armed_for = None;

    loop {
        let next_timer = match check(pool).await {
            Ok(next_timer) => next_timer,
            Err(error) => {
                eprintln!("SMS scheduler {task} check failed: {error}. Retrying.");
                armed_for = None;
                sleep(RETRY_DELAY).await;
                continue;
            }
        };

        match next_timer {
            Some(next) if armed_for != Some(next.check_at) => {
                timer.as_mut().reset(next.deadline);
                armed_for = Some(next.check_at);
                println!("SMS scheduler next {task} check: {}", next.check_at);
            }
            Some(_) => {}
            None => armed_for = None,
        }

        tokio::select! {
            () = &mut timer, if armed_for.is_some() => armed_for = None,
            result = changes.changed() => result?,
        }
    }
}

async fn check_sends(pool: &PgPool) -> Result<Option<QueueTimer>, sqlx::Error> {
    let (has_due_jobs, next_attempt_at, checked_at): (bool, Option<DateTime<Utc>>, DateTime<Utc>) =
        sqlx::query_as(
            "SELECT EXISTS (
                 SELECT 1 FROM sms_jobs
                 WHERE status = 'queued'
                   AND next_attempt_at <= statement_timestamp()
                   AND send_by > statement_timestamp()
             ), (
                 SELECT next_attempt_at FROM sms_jobs
                 WHERE status = 'queued' AND next_attempt_at > statement_timestamp()
                 ORDER BY next_attempt_at, id
                 LIMIT 1
             ), statement_timestamp()",
        )
        .fetch_one(pool)
        .await?;

    let timer = next_attempt_at.map(|time| QueueTimer::at(time, checked_at));
    if has_due_jobs {
        sqlx::query("NOTIFY sms_work_available")
            .execute(pool)
            .await?;
        println!("SMS scheduler published sms_work_available.");
    }

    Ok(timer)
}

async fn check_expiry(pool: &PgPool) -> Result<Option<QueueTimer>, sqlx::Error> {
    loop {
        let (next_deadline, checked_at): (Option<DateTime<Utc>>, DateTime<Utc>) = sqlx::query_as(
            "SELECT (
                 SELECT send_by FROM sms_jobs
                 WHERE status = 'queued'
                 ORDER BY send_by, id
                 LIMIT 1
             ), statement_timestamp()",
        )
        .fetch_one(pool)
        .await?;

        match next_deadline {
            Some(deadline) if deadline <= checked_at => {
                sqlx::query(include_str!("expire_jobs.sql"))
                    .execute(pool)
                    .await?;
            }
            Some(deadline) => return Ok(Some(QueueTimer::at(deadline, checked_at))),
            None => return Ok(None),
        }
    }
}
