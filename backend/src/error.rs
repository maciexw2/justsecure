use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

pub enum ErrorMessage {
    BadRequest(String),
    Unauthorized,
    Forbidden,
    NotFound,
    Conflict,
    Expired,
    TooLarge,
    Internal,
}

pub struct HttpError(pub ErrorMessage);
pub type ApiResult<T> = Result<T, HttpError>;

impl HttpError {
    pub fn bad(message: impl Into<String>) -> Self {
        Self(ErrorMessage::BadRequest(message.into()))
    }
    pub fn internal(error: impl std::fmt::Display) -> Self {
        tracing::error!(%error, "Request failed");
        Self(ErrorMessage::Internal)
    }
}

impl From<sqlx::Error> for HttpError {
    fn from(error: sqlx::Error) -> Self {
        if error
            .as_database_error()
            .is_some_and(|db| db.is_unique_violation())
        {
            return Self(ErrorMessage::Conflict);
        }
        if matches!(error, sqlx::Error::RowNotFound) {
            return Self(ErrorMessage::NotFound);
        }
        Self::internal(error)
    }
}

impl IntoResponse for HttpError {
    fn into_response(self) -> Response {
        use ErrorMessage::*;
        let (code, message) = match &self.0 {
            BadRequest(message) => (StatusCode::BAD_REQUEST, message.as_str()),
            Unauthorized => (StatusCode::UNAUTHORIZED, "Sign in with valid credentials."),
            Forbidden => (StatusCode::FORBIDDEN, "The file password is incorrect."),
            NotFound => (StatusCode::NOT_FOUND, "The requested item was not found."),
            Conflict => (
                StatusCode::CONFLICT,
                "That email is already registered. Reload if your profile has changed.",
            ),
            Expired => (StatusCode::GONE, "This share has expired."),
            TooLarge => (StatusCode::PAYLOAD_TOO_LARGE, "A file can be up to 25 MiB."),
            Internal => (
                StatusCode::INTERNAL_SERVER_ERROR,
                "The server could not complete the request.",
            ),
        };
        (code, Json(json!({ "message": message }))).into_response()
    }
}
