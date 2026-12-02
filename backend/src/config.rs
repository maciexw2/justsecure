use base64::{Engine, engine::general_purpose::STANDARD};
use jsonwebtoken::{DecodingKey, EncodingKey};
use std::{env, io, path::PathBuf};

pub struct Config {
    pub database_url: String,
    pub jwt_encoder: EncodingKey,
    pub jwt_decoder: DecodingKey,
    pub jwt_maxage: i64,
    pub file_auth_key: [u8; 32],
    pub port: u16,
    pub frontend_origin: String,
    pub cookie_secure: bool,
    pub private_key_dir: PathBuf,
}

impl Config {
    pub fn load() -> Result<Self, Box<dyn std::error::Error>> {
        let jwt_secret = env::var("JWT_SECRET_KEY")?;
        let jwt_maxage = env::var("JWT_MAXAGE")
            .unwrap_or_else(|_| "60".into())
            .parse()?;
        let file_auth_key = STANDARD
            .decode(env::var("FILE_AUTH_KEY")?)?
            .try_into()
            .map_err(|_| io::Error::other("FILE_AUTH_KEY must contain 32 base64-encoded bytes"))?;
        if jwt_secret.len() < 32 || !(1..=1440).contains(&jwt_maxage) {
            return Err(io::Error::other(
                "Use a JWT_SECRET_KEY of at least 32 bytes and JWT_MAXAGE of 1–1440 minutes",
            )
            .into());
        }
        Ok(Self {
            database_url: env::var("DATABASE_URL")?,
            jwt_encoder: EncodingKey::from_secret(jwt_secret.as_bytes())?,
            jwt_decoder: DecodingKey::from_secret(jwt_secret.as_bytes())?,
            jwt_maxage,
            file_auth_key,
            port: env::var("PORT").unwrap_or_else(|_| "8000".into()).parse()?,
            frontend_origin: env::var("FRONTEND_ORIGIN")
                .unwrap_or_else(|_| "http://localhost:3000".into()),
            cookie_secure: env::var("COOKIE_SECURE")
                .unwrap_or_else(|_| "false".into())
                .parse()?,
            private_key_dir: env::var_os("PRIVATE_KEY_DIR")
                .map(PathBuf::from)
                .unwrap_or_else(|| "./private_keys".into()),
        })
    }
}
