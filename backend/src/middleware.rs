use axum::{
    extract::{Request, State},
    http::{Method, header},
    middleware::Next,
    response::Response,
};
use axum_extra::extract::CookieJar;
use std::sync::Arc;

use crate::{
    AppState,
    db::UserExt,
    error::{ApiResult, ErrorMessage, HttpError},
    models::User,
    utils::token,
};

#[derive(Clone)]
pub struct JWTAuthMiddleware(pub User);

pub async fn authenticate(
    State(state): State<Arc<AppState>>,
    cookies: CookieJar,
    mut request: Request,
    next: Next,
) -> ApiResult<Response> {
    let unauthorized = || HttpError(ErrorMessage::Unauthorized);
    let credential = if let Some(header) = request.headers().get(header::AUTHORIZATION) {
        let (scheme, value) = header
            .to_str()
            .ok()
            .and_then(|header| header.split_once(' '))
            .ok_or_else(unauthorized)?;
        if !scheme.eq_ignore_ascii_case("bearer") {
            return Err(unauthorized());
        }
        value
    } else {
        if !matches!(*request.method(), Method::GET | Method::HEAD)
            && request
                .headers()
                .get(header::ORIGIN)
                .and_then(|origin| origin.to_str().ok())
                != Some(&state.config.frontend_origin)
        {
            return Err(unauthorized());
        }
        cookies
            .get("token")
            .map(|cookie| cookie.value())
            .ok_or_else(unauthorized)?
    };
    let claims = token::decode_token(&state.config, credential)?;
    let user = state.db.user_by_id(claims.sub).await.map_err(|error| {
        if matches!(error, sqlx::Error::RowNotFound) {
            unauthorized()
        } else {
            error.into()
        }
    })?;
    request.extensions_mut().insert(JWTAuthMiddleware(user));
    Ok(next.run(request).await)
}
