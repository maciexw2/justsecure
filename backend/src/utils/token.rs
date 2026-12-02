use chrono::Utc;
use jsonwebtoken::{Algorithm, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::{
    config::Config,
    error::{ApiResult, ErrorMessage, HttpError},
};

#[derive(Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,
    pub iat: i64,
    pub exp: i64,
}

pub fn create_token(config: &Config, user_id: Uuid) -> ApiResult<(String, i64)> {
    let now = Utc::now().timestamp();
    let exp = now + config.jwt_maxage * 60;
    let token = jsonwebtoken::encode(
        &Header::new(Algorithm::HS256),
        &Claims {
            sub: user_id,
            iat: now,
            exp,
        },
        &config.jwt_encoder,
    )
    .map_err(HttpError::internal)?;
    Ok((token, exp))
}

pub fn decode_token(config: &Config, token: &str) -> ApiResult<Claims> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.leeway = 0;
    jsonwebtoken::decode(token, &config.jwt_decoder, &validation)
        .map(|token| token.claims)
        .map_err(|_| HttpError(ErrorMessage::Unauthorized))
}
