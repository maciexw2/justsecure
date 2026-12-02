use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;
use validator::{Validate, ValidationError};

use crate::{
    error::{ApiResult, HttpError},
    models::User,
};

#[derive(Deserialize, Validate)]
pub struct RegisterUserDto {
    #[validate(length(min = 1, max = 80))]
    pub name: String,
    #[validate(email, length(max = 254))]
    pub email: String,
    #[validate(length(min = 8, max = 64))]
    pub password: String,
}

#[derive(Deserialize, Validate)]
pub struct LoginUserDto {
    #[validate(email, length(max = 254))]
    pub email: String,
    #[validate(length(min = 1, max = 64))]
    pub password: String,
}

#[derive(Deserialize, Validate)]
pub struct FilterUserDto {
    #[validate(length(min = 2, max = 254))]
    pub query: String,
}

#[derive(Deserialize, Validate)]
pub struct NameDto {
    #[validate(length(min = 1, max = 80))]
    pub name: String,
}

#[derive(Deserialize, Validate)]
pub struct PasswordDto {
    #[validate(length(min = 1, max = 64))]
    pub old_password: String,
    #[validate(length(min = 8, max = 64))]
    pub new_password: String,
}

#[derive(Validate)]
pub struct FileUploadDto {
    #[validate(email, length(max = 254))]
    pub recipient_email: String,
    #[validate(length(min = 8, max = 64))]
    pub password: String,
    #[validate(custom(function = "future_date"))]
    pub expiration_date: DateTime<Utc>,
}

fn future_date(value: &DateTime<Utc>) -> Result<(), ValidationError> {
    if *value > Utc::now() {
        Ok(())
    } else {
        Err(ValidationError::new("future_date"))
    }
}

#[derive(Deserialize, Validate)]
pub struct RetrieveDto {
    pub shared_id: Uuid,
    #[validate(length(min = 1, max = 64))]
    pub password: String,
}

#[derive(Deserialize, Validate)]
pub struct Pagination {
    #[serde(default = "first_page")]
    #[validate(range(min = 1, max = 1000000))]
    pub page: i64,
    #[serde(default = "default_limit")]
    #[validate(range(min = 1, max = 100))]
    pub limit: i64,
}

fn first_page() -> i64 {
    1
}
fn default_limit() -> i64 {
    10
}

#[derive(Serialize, FromRow)]
pub struct FileListRow {
    pub shared_id: Uuid,
    pub file_name: String,
    pub file_size: i64,
    pub peer_email: String,
    pub expiration_date: DateTime<Utc>,
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize)]
pub struct FilePage {
    pub items: Vec<FileListRow>,
    pub total: i64,
    pub page: i64,
    pub limit: i64,
}

#[derive(Serialize)]
pub struct PublicUser {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl From<User> for PublicUser {
    fn from(user: User) -> Self {
        Self {
            id: user.id,
            name: user.name,
            email: user.email,
            created_at: user.created_at,
            updated_at: user.updated_at,
        }
    }
}

pub fn validate(value: &impl Validate) -> ApiResult<()> {
    value.validate().map_err(|errors| {
        let mut fields: Vec<_> = errors
            .field_errors()
            .into_iter()
            .map(|(field, _)| field.replace('_', " "))
            .collect();
        fields.sort_unstable();
        HttpError::bad(format!(
            "Check the following fields: {}.",
            fields.join(", ")
        ))
    })
}
