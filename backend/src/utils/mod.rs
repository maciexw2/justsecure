pub mod decrypt;
pub mod encrypt;
pub mod keys;
pub mod password;
pub mod token;

use crate::error::{ApiResult, HttpError};

pub async fn blocking<T: Send + 'static>(
    task: impl FnOnce() -> ApiResult<T> + Send + 'static,
) -> ApiResult<T> {
    tokio::task::spawn_blocking(task)
        .await
        .map_err(HttpError::internal)?
}
