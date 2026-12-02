mod config;
mod db;
mod dtos;
mod error;
mod middleware;
mod models;
mod router;
mod utils;

use config::Config;
use db::DBClient;
use sqlx::postgres::PgPoolOptions;
use std::sync::Arc;
use tokio_cron_scheduler::{Job, JobScheduler};
use tracing_subscriber::EnvFilter;

pub struct AppState {
    config: Config,
    db: DBClient,
    dummy_password_hash: String,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    dotenv::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();
    let config = Config::load()?;
    let db = DBClient(
        PgPoolOptions::new()
            .max_connections(10)
            .connect(&config.database_url)
            .await?,
    );
    sqlx::migrate!().run(&db.0).await?;
    let args: Vec<_> = std::env::args().skip(1).collect();
    if args == ["--migrate-only"] {
        tracing::info!("Migrations applied");
        return Ok(());
    }

    let dummy_password_hash = utils::password::hash("SecureShare startup password")
        .map_err(|_| std::io::Error::other("Could not initialize Argon2"))?;
    let state = Arc::new(AppState {
        config,
        db,
        dummy_password_hash,
    });
    let cleanup = state.clone();
    let scheduler = JobScheduler::new().await?;
    scheduler
        .add(Job::new_async("0 0 * * * *", move |_, _| {
            let cleanup = cleanup.clone();
            Box::pin(async move {
                match cleanup.db.delete_expired_files().await {
                    Ok(count) => tracing::info!(count, "Removed expired or orphaned files"),
                    Err(error) => tracing::error!(%error, "File cleanup failed"),
                }
            })
        })?)
        .await?;
    scheduler.start().await?;

    let address = ("127.0.0.1", state.config.port);
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(address = %listener.local_addr()?, "SecureShare API listening");
    axum::serve(listener, router::router(state)?)
        .with_graceful_shutdown(async {
            if let Err(error) = tokio::signal::ctrl_c().await {
                tracing::error!(%error, "Failed to listen for shutdown");
            }
        })
        .await?;
    Ok(())
}
