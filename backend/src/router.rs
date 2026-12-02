use axum::{
    Extension, Json, Router,
    extract::{
        DefaultBodyLimit, Multipart, Query, State,
        multipart::{MultipartError, MultipartRejection},
        rejection::{JsonRejection, QueryRejection},
    },
    http::{HeaderValue, Method, StatusCode, header},
    middleware,
    response::IntoResponse,
    routing::{get, post, put},
};
use axum_extra::extract::{
    CookieJar,
    cookie::{Cookie, SameSite},
};
use chrono::{DateTime, Utc};
use serde::Serialize;
use std::sync::Arc;
use time::Duration;
use tower::limit::GlobalConcurrencyLimitLayer;
use tower_http::{cors::CorsLayer, trace::TraceLayer};
use uuid::Uuid;

use crate::{
    AppState,
    db::{NewFile, UserExt},
    dtos::{
        self, FileUploadDto, FilterUserDto, LoginUserDto, NameDto, Pagination, PasswordDto,
        PublicUser, RegisterUserDto, RetrieveDto,
    },
    error::{ApiResult, ErrorMessage, HttpError},
    middleware::{JWTAuthMiddleware, authenticate},
    utils::{blocking, decrypt, encrypt, keys, password, token},
};

const MAX_FILE_SIZE: usize = 25 * 1024 * 1024;
const MAX_MULTIPART_SIZE: usize = MAX_FILE_SIZE + 64 * 1024;

pub fn router(state: Arc<AppState>) -> Result<Router, axum::http::header::InvalidHeaderValue> {
    let cors = CorsLayer::new()
        .allow_origin(state.config.frontend_origin.parse::<HeaderValue>()?)
        .allow_credentials(true)
        .allow_methods([Method::GET, Method::POST, Method::PUT])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE]);
    let protected = Router::new()
        .route("/users/me", get(me))
        .route("/users/name", put(update_name))
        .route("/users/password", put(update_password))
        .route("/users/search-emails", get(search))
        .route(
            "/file/upload",
            post(upload).layer(DefaultBodyLimit::max(MAX_MULTIPART_SIZE)),
        )
        .route("/file/retrieve", post(retrieve))
        .route("/list/send", get(sent))
        .route("/list/receive", get(received))
        .route_layer(middleware::from_fn_with_state(state.clone(), authenticate));

    Ok(Router::new().nest("/api", Router::new()
        .route("/auth/register", post(register))
        .route("/auth/login", post(login))
        .merge(protected)
        .fallback(|| async { HttpError(ErrorMessage::NotFound) }))
        .with_state(state)
        .layer(DefaultBodyLimit::max(16 * 1024))
        .layer(GlobalConcurrencyLimitLayer::new(8))
        .layer(cors)
        .layer(TraceLayer::new_for_http().make_span_with(|request: &axum::http::Request<_>| {
            tracing::debug_span!("request", method = %request.method())
        })))
}

fn json<T>(payload: Result<Json<T>, JsonRejection>) -> ApiResult<T> {
    payload
        .map(|Json(payload)| payload)
        .map_err(|error| HttpError::bad(error.body_text()))
}

fn query<T>(payload: Result<Query<T>, QueryRejection>) -> ApiResult<T> {
    payload
        .map(|Query(payload)| payload)
        .map_err(|error| HttpError::bad(error.body_text()))
}

async fn register(
    State(state): State<Arc<AppState>>,
    payload: Result<Json<RegisterUserDto>, JsonRejection>,
) -> ApiResult<impl IntoResponse> {
    let mut payload = json(payload)?;
    payload.name = payload.name.trim().into();
    payload.email = payload.email.trim().to_ascii_lowercase();
    dtos::validate(&payload)?;

    let id = Uuid::new_v4();
    let dir = state.config.private_key_dir.clone();
    let (hash, public_key) = blocking(move || {
        Ok((
            password::hash(&payload.password)?,
            keys::generate(&dir, id)?,
        ))
    })
    .await?;
    let result = state
        .db
        .create_user(id, &payload.name, &payload.email, &hash, &public_key)
        .await;
    if matches!(&result, Err(sqlx::Error::Database(_))) {
        let path = state.config.private_key_dir.join(format!("{id}.pem"));
        if let Err(error) = tokio::fs::remove_file(path).await {
            tracing::error!(%error, "Could not remove unused private key");
        }
    }
    Ok((StatusCode::CREATED, Json(PublicUser::from(result?))))
}

#[derive(Serialize)]
struct LoginResponse {
    token: String,
    expires_at: i64,
    user: PublicUser,
}

async fn login(
    State(state): State<Arc<AppState>>,
    jar: CookieJar,
    payload: Result<Json<LoginUserDto>, JsonRejection>,
) -> ApiResult<impl IntoResponse> {
    let mut payload = json(payload)?;
    payload.email = payload.email.trim().to_ascii_lowercase();
    dtos::validate(&payload)?;
    let user = state.db.user_by_email(&payload.email).await?;
    let hash = user
        .as_ref()
        .map(|user| user.password.clone())
        .unwrap_or_else(|| state.dummy_password_hash.clone());
    let valid = blocking(move || password::verify(&payload.password, &hash)).await?;
    let user = user
        .filter(|_| valid)
        .ok_or(HttpError(ErrorMessage::Unauthorized))?;
    let (token, expires_at) = token::create_token(&state.config, user.id)?;
    let cookie = Cookie::build(("token", token.clone()))
        .http_only(true)
        .same_site(SameSite::Lax)
        .secure(state.config.cookie_secure)
        .path("/api")
        .max_age(Duration::minutes(state.config.jwt_maxage))
        .build();
    Ok((
        jar.add(cookie),
        [(header::CACHE_CONTROL, "no-store")],
        Json(LoginResponse {
            token,
            expires_at,
            user: user.into(),
        }),
    ))
}

async fn me(Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>) -> Json<PublicUser> {
    Json(user.into())
}

async fn update_name(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Json<NameDto>, JsonRejection>,
) -> ApiResult<Json<PublicUser>> {
    let mut payload = json(payload)?;
    payload.name = payload.name.trim().into();
    dtos::validate(&payload)?;
    Ok(Json(
        state.db.update_name(user.id, &payload.name).await?.into(),
    ))
}

async fn update_password(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Json<PasswordDto>, JsonRejection>,
) -> ApiResult<StatusCode> {
    let payload = json(payload)?;
    dtos::validate(&payload)?;
    let previous = user.password.clone();
    let new_hash = blocking(move || {
        if !password::verify(&payload.old_password, &previous)? {
            return Err(HttpError::bad("The current password is incorrect."));
        }
        password::hash(&payload.new_password)
    })
    .await?;
    if !state
        .db
        .update_password(user.id, &user.password, &new_hash)
        .await?
    {
        return Err(HttpError::bad(
            "The password changed. Enter your current password and try again.",
        ));
    }
    Ok(StatusCode::NO_CONTENT)
}

async fn search(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Query<FilterUserDto>, QueryRejection>,
) -> ApiResult<Json<Vec<String>>> {
    let mut payload = query(payload)?;
    payload.query = payload.query.trim().to_ascii_lowercase();
    dtos::validate(&payload)?;
    Ok(Json(state.db.search_emails(user.id, &payload.query).await?))
}

fn multipart_error(error: MultipartError) -> HttpError {
    if error.status() == StatusCode::PAYLOAD_TOO_LARGE {
        return HttpError(ErrorMessage::TooLarge);
    }
    HttpError::bad("The upload could not be read.")
}

fn clean_filename(name: &str) -> ApiResult<String> {
    let name = name.rsplit(['/', '\\']).next().unwrap_or_default().trim();
    if name.is_empty()
        || matches!(name, "." | "..")
        || name.len() > 255
        || name.chars().any(char::is_control)
    {
        return Err(HttpError::bad("Enter a valid filename of up to 255 bytes."));
    }
    Ok(name.into())
}

async fn upload(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    form: Result<Multipart, MultipartRejection>,
) -> ApiResult<impl IntoResponse> {
    let mut form = form.map_err(|_| HttpError::bad("Send the file as multipart form data."))?;
    let (mut file, mut recipient, mut passphrase, mut expiration) = (None, None, None, None);
    while let Some(field) = form.next_field().await.map_err(multipart_error)? {
        let name = field.name().unwrap_or_default();
        if name == "file" && file.is_none() {
            let filename = clean_filename(field.file_name().unwrap_or_default())?;
            let bytes = field.bytes().await.map_err(multipart_error)?;
            if bytes.len() > MAX_FILE_SIZE {
                return Err(HttpError(ErrorMessage::TooLarge));
            }
            file = Some((filename, bytes));
            continue;
        }
        let target = match name {
            "recipient_email" if recipient.is_none() => &mut recipient,
            "password" if passphrase.is_none() => &mut passphrase,
            "expiration_date" if expiration.is_none() => &mut expiration,
            _ => return Err(HttpError::bad("Unexpected or duplicate upload field.")),
        };
        let value = field.bytes().await.map_err(multipart_error)?;
        if value.len() > 1024 {
            return Err(HttpError::bad("An upload field is too long."));
        }
        *target = Some(
            String::from_utf8(value.to_vec())
                .map_err(|_| HttpError::bad("The upload contains invalid text."))?,
        );
    }

    let (name, bytes) = file.ok_or_else(|| HttpError::bad("Select a file."))?;
    let expiration = expiration
        .and_then(|value| DateTime::parse_from_rfc3339(&value).ok())
        .ok_or_else(|| HttpError::bad("Choose a future expiration date."))?
        .with_timezone(&Utc);
    let dto = FileUploadDto {
        recipient_email: recipient.unwrap_or_default().trim().to_ascii_lowercase(),
        password: passphrase.unwrap_or_default(),
        expiration_date: expiration,
    };
    dtos::validate(&dto)?;
    let recipient = state.db.recipient(user.id, &dto.recipient_email).await?;
    let id = Uuid::new_v4();
    let size = bytes.len() as i64;
    let key = state.config.file_auth_key;
    let (envelope, hash) = blocking(move || {
        let envelope = encrypt::encrypt(&bytes, &recipient.public_key, &key, id, recipient.id)?;
        Ok((envelope, password::hash(&dto.password)?))
    })
    .await?;
    if expiration <= Utc::now() {
        return Err(HttpError(ErrorMessage::Expired));
    }
    let shared_id = state
        .db
        .save_file(NewFile {
            id,
            sender: user.id,
            recipient: recipient.id,
            name: &name,
            size,
            envelope,
            password: &hash,
            expiration,
        })
        .await?;
    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({ "shared_id": shared_id })),
    ))
}

async fn retrieve(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Json<RetrieveDto>, JsonRejection>,
) -> ApiResult<impl IntoResponse> {
    let payload = json(payload)?;
    dtos::validate(&payload)?;
    let link = state.db.shared_link(payload.shared_id, user.id).await?;
    if link.expiration_date <= Utc::now() {
        return Err(HttpError(ErrorMessage::Expired));
    }
    let allowed = blocking(move || password::verify(&payload.password, &link.password)).await?;
    if !allowed {
        return Err(HttpError(ErrorMessage::Forbidden));
    }

    let file = state
        .db
        .encrypted_file(link.file_id, payload.shared_id, user.id)
        .await?;
    let name = file.file_name.clone();
    let key = state.config.file_auth_key;
    let path = state.config.private_key_dir.clone();
    let bytes =
        blocking(move || decrypt::decrypt(file, &key, &path, link.file_id, user.id)).await?;
    if link.expiration_date <= Utc::now() {
        return Err(HttpError(ErrorMessage::Expired));
    }

    let mut encoded = String::new();
    for byte in name.bytes() {
        use std::fmt::Write;
        if byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'.' | b'_') {
            encoded.push(byte as char);
        } else {
            write!(encoded, "%{byte:02X}").map_err(HttpError::internal)?;
        }
    }
    let headers = [
        (
            header::CONTENT_TYPE,
            HeaderValue::from_static("application/octet-stream"),
        ),
        (
            header::CONTENT_DISPOSITION,
            HeaderValue::from_str(&format!("attachment; filename*=UTF-8''{encoded}"))
                .map_err(HttpError::internal)?,
        ),
        (
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ),
        (header::CACHE_CONTROL, HeaderValue::from_static("no-store")),
    ];
    Ok((headers, bytes))
}

async fn sent(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Query<Pagination>, QueryRejection>,
) -> ApiResult<Json<dtos::FilePage>> {
    let paging = query(payload)?;
    dtos::validate(&paging)?;
    Ok(Json(state.db.list_files(user.id, paging, true).await?))
}

async fn received(
    State(state): State<Arc<AppState>>,
    Extension(JWTAuthMiddleware(user)): Extension<JWTAuthMiddleware>,
    payload: Result<Query<Pagination>, QueryRejection>,
) -> ApiResult<Json<dtos::FilePage>> {
    let paging = query(payload)?;
    dtos::validate(&paging)?;
    Ok(Json(state.db.list_files(user.id, paging, false).await?))
}
