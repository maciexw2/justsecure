use base64::{Engine, engine::general_purpose::STANDARD};
use getrandom::SysRng;
use rsa::{
    PrivateKey, PublicKey,
    pkcs8::{DecodePrivateKey, DecodePublicKey, EncodePrivateKey, EncodePublicKey, LineEnding},
};
use std::{
    fs::{self, DirBuilder, OpenOptions},
    io::Write,
    os::unix::fs::{DirBuilderExt, OpenOptionsExt},
    path::Path,
};
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::error::{ApiResult, HttpError};

pub fn generate(dir: &Path, id: Uuid) -> ApiResult<String> {
    let private = PrivateKey::new(&mut SysRng, 2048).map_err(HttpError::internal)?;
    let pem = private
        .to_pkcs8_pem(LineEnding::LF)
        .map_err(HttpError::internal)?;
    let public = private
        .to_public_key()
        .to_public_key_pem(LineEnding::LF)
        .map_err(HttpError::internal)?;
    DirBuilder::new()
        .recursive(true)
        .mode(0o700)
        .create(dir)
        .map_err(HttpError::internal)?;
    let path = dir.join(format!("{id}.pem"));
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(&path)
        .map_err(HttpError::internal)?;
    if let Err(error) = file.write_all(pem.as_bytes()).and_then(|_| file.sync_all()) {
        let _ = fs::remove_file(path);
        return Err(HttpError::internal(error));
    }
    Ok(STANDARD.encode(public))
}

pub fn public_key(encoded: &str) -> ApiResult<PublicKey> {
    let pem = STANDARD.decode(encoded).map_err(HttpError::internal)?;
    PublicKey::from_public_key_pem(std::str::from_utf8(&pem).map_err(HttpError::internal)?)
        .map_err(HttpError::internal)
}

pub fn private_key(dir: &Path, id: Uuid) -> ApiResult<PrivateKey> {
    let pem = Zeroizing::new(
        fs::read_to_string(dir.join(format!("{id}.pem"))).map_err(HttpError::internal)?,
    );
    PrivateKey::from_pkcs8_pem(&pem).map_err(HttpError::internal)
}
