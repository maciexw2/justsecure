use async_trait::async_trait;
use chrono::{DateTime, Utc};
use sqlx::{Pool, Postgres};
use uuid::Uuid;

use crate::utils::encrypt::Envelope;
use crate::{
    dtos::{FileListRow, FilePage, Pagination},
    models::{EncryptedFile, Recipient, SharedLink, User},
};

type DbResult<T> = Result<T, sqlx::Error>;
const USER_COLUMNS: &str = "id, name, email, password, created_at, updated_at";

pub struct DBClient(pub Pool<Postgres>);

pub struct NewFile<'a> {
    pub id: Uuid,
    pub sender: Uuid,
    pub recipient: Uuid,
    pub name: &'a str,
    pub size: i64,
    pub envelope: Envelope,
    pub password: &'a str,
    pub expiration: DateTime<Utc>,
}

#[async_trait]
pub trait UserExt {
    async fn create_user(
        &self,
        id: Uuid,
        name: &str,
        email: &str,
        password: &str,
        public_key: &str,
    ) -> DbResult<User>;
    async fn user_by_id(&self, id: Uuid) -> DbResult<User>;
    async fn user_by_email(&self, email: &str) -> DbResult<Option<User>>;
    async fn update_name(&self, id: Uuid, name: &str) -> DbResult<User>;
    async fn update_password(&self, id: Uuid, previous: &str, next: &str) -> DbResult<bool>;
    async fn search_emails(&self, sender: Uuid, query: &str) -> DbResult<Vec<String>>;
}

#[async_trait]
impl UserExt for DBClient {
    async fn create_user(
        &self,
        id: Uuid,
        name: &str,
        email: &str,
        password: &str,
        public_key: &str,
    ) -> DbResult<User> {
        sqlx::query_as(&format!("INSERT INTO users (id, name, email, password, public_key) VALUES ($1, $2, $3, $4, $5) RETURNING {USER_COLUMNS}"))
            .bind(id).bind(name).bind(email).bind(password).bind(public_key).fetch_one(&self.0).await
    }

    async fn user_by_id(&self, id: Uuid) -> DbResult<User> {
        sqlx::query_as(&format!("SELECT {USER_COLUMNS} FROM users WHERE id = $1"))
            .bind(id)
            .fetch_one(&self.0)
            .await
    }

    async fn user_by_email(&self, email: &str) -> DbResult<Option<User>> {
        sqlx::query_as(&format!(
            "SELECT {USER_COLUMNS} FROM users WHERE email = $1"
        ))
        .bind(email)
        .fetch_optional(&self.0)
        .await
    }

    async fn update_name(&self, id: Uuid, name: &str) -> DbResult<User> {
        sqlx::query_as(&format!(
            "UPDATE users SET name = $2, updated_at = now() WHERE id = $1 RETURNING {USER_COLUMNS}"
        ))
        .bind(id)
        .bind(name)
        .fetch_one(&self.0)
        .await
    }

    async fn update_password(&self, id: Uuid, previous: &str, next: &str) -> DbResult<bool> {
        let result = sqlx::query(
            "UPDATE users SET password = $3, updated_at = now() WHERE id = $1 AND password = $2",
        )
        .bind(id)
        .bind(previous)
        .bind(next)
        .execute(&self.0)
        .await?;
        Ok(result.rows_affected() == 1)
    }

    async fn search_emails(&self, sender: Uuid, query: &str) -> DbResult<Vec<String>> {
        sqlx::query_scalar("SELECT email FROM users WHERE id <> $1 AND public_key <> '' AND strpos(email, $2) > 0 ORDER BY (strpos(email, $2) = 1) DESC, email LIMIT 8")
            .bind(sender).bind(query).fetch_all(&self.0).await
    }
}

impl DBClient {
    pub async fn recipient(&self, sender: Uuid, email: &str) -> DbResult<Recipient> {
        sqlx::query_as(
            "SELECT id, public_key FROM users WHERE id <> $1 AND email = $2 AND public_key <> ''",
        )
        .bind(sender)
        .bind(email)
        .fetch_one(&self.0)
        .await
    }

    pub async fn save_file(&self, file: NewFile<'_>) -> DbResult<Uuid> {
        let mut tx = self.0.begin().await?;
        sqlx::query("INSERT INTO files (id, user_id, file_name, file_size, encrypted_aes_key, encrypted_file, iv, integrity_tag) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)")
            .bind(file.id).bind(file.sender).bind(file.name).bind(file.size)
            .bind(file.envelope.encrypted_aes_key).bind(file.envelope.encrypted_file)
            .bind(file.envelope.iv.as_slice()).bind(file.envelope.integrity_tag.as_slice())
            .execute(&mut *tx).await?;
        let shared_id = sqlx::query_scalar("INSERT INTO shared_links (file_id, recipient_user_id, password, expiration_date) VALUES ($1, $2, $3, $4) RETURNING id")
            .bind(file.id).bind(file.recipient).bind(file.password).bind(file.expiration)
            .fetch_one(&mut *tx).await?;
        tx.commit().await?;
        Ok(shared_id)
    }

    pub async fn shared_link(&self, id: Uuid, recipient: Uuid) -> DbResult<SharedLink> {
        sqlx::query_as("SELECT file_id, password, expiration_date FROM shared_links WHERE id = $1 AND recipient_user_id = $2")
            .bind(id).bind(recipient).fetch_one(&self.0).await
    }

    pub async fn encrypted_file(
        &self,
        id: Uuid,
        shared_id: Uuid,
        recipient: Uuid,
    ) -> DbResult<EncryptedFile> {
        sqlx::query_as("SELECT f.file_name, f.encrypted_aes_key, f.encrypted_file, f.iv, f.integrity_tag FROM files f JOIN shared_links s ON s.file_id = f.id WHERE f.id = $1 AND s.id = $2 AND s.recipient_user_id = $3 AND s.expiration_date > now()")
            .bind(id).bind(shared_id).bind(recipient).fetch_one(&self.0).await
    }

    pub async fn list_files(
        &self,
        user: Uuid,
        paging: Pagination,
        sent: bool,
    ) -> DbResult<FilePage> {
        let (owner, peer) = if sent {
            ("f.user_id", "s.recipient_user_id")
        } else {
            ("s.recipient_user_id", "f.user_id")
        };
        let from = format!(
            "FROM files f JOIN shared_links s ON s.file_id = f.id JOIN users u ON u.id = {peer} WHERE {owner} = $1 AND s.expiration_date > now()"
        );
        let mut tx = self.0.begin().await?;
        // keep the count and rows in the same snapshot if a share disapears
        sqlx::query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            .execute(&mut *tx)
            .await?;
        let total: i64 = sqlx::query_scalar(&format!("SELECT count(*) {from}"))
            .bind(user)
            .fetch_one(&mut *tx)
            .await?;
        let last = ((total + paging.limit - 1) / paging.limit).max(1);
        let page = paging.page.min(last);
        let items: Vec<FileListRow> = sqlx::query_as(&format!(
            "SELECT s.id AS shared_id, f.file_name, f.file_size, u.email AS peer_email, s.expiration_date, s.created_at {from} ORDER BY s.created_at DESC, s.id DESC LIMIT $2 OFFSET $3"
        )).bind(user).bind(paging.limit).bind((page - 1) * paging.limit).fetch_all(&mut *tx).await?;
        tx.commit().await?;
        Ok(FilePage {
            items,
            total,
            page,
            limit: paging.limit,
        })
    }

    pub async fn delete_expired_files(&self) -> DbResult<u64> {
        let result = sqlx::query("DELETE FROM files f WHERE EXISTS (SELECT 1 FROM shared_links s WHERE s.file_id = f.id AND s.expiration_date <= now()) OR NOT EXISTS (SELECT 1 FROM shared_links s WHERE s.file_id = f.id)")
            .execute(&self.0).await?;
        Ok(result.rows_affected())
    }
}
