use chrono::{DateTime, Utc};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Clone, FromRow)]
pub struct User {
    pub id: Uuid,
    pub name: String,
    pub email: String,
    pub password: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(FromRow)]
pub struct Recipient {
    pub id: Uuid,
    pub public_key: String,
}

#[derive(FromRow)]
pub struct SharedLink {
    pub file_id: Uuid,
    pub password: String,
    pub expiration_date: DateTime<Utc>,
}

#[derive(FromRow)]
pub struct EncryptedFile {
    pub file_name: String,
    pub encrypted_aes_key: Vec<u8>,
    pub encrypted_file: Vec<u8>,
    pub iv: Vec<u8>,
    pub integrity_tag: Vec<u8>,
}
