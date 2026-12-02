use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier, password_hash::SaltString};
use rand::rngs::OsRng;

use crate::error::{ApiResult, HttpError};

pub fn hash(password: &str) -> ApiResult<String> {
    if password.chars().count() > 64 {
        return Err(HttpError::bad("Passwords can be up to 64 characters."));
    }
    let salt = SaltString::generate(&mut OsRng);
    Ok(Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map_err(HttpError::internal)?
        .to_string())
}

pub fn verify(password: &str, hash: &str) -> ApiResult<bool> {
    if password.chars().count() > 64 {
        return Err(HttpError::bad("Passwords can be up to 64 characters."));
    }
    let parsed = PasswordHash::new(hash).map_err(HttpError::internal)?;
    match Argon2::default().verify_password(password.as_bytes(), &parsed) {
        Ok(()) => Ok(true),
        Err(argon2::password_hash::Error::Password) => Ok(false),
        Err(error) => Err(HttpError::internal(error)),
    }
}
