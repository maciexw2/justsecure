use aes::{
    Aes256,
    cipher::{BlockDecryptMut, KeyIvInit, block_padding::Pkcs7},
};
use getrandom::SysRng;
use hmac::Mac;
use rsa::Pkcs1v15Encrypt;
use std::path::Path;
use uuid::Uuid;
use zeroize::Zeroizing;

use super::{encrypt::envelope_mac, keys};
use crate::{
    error::{ApiResult, HttpError},
    models::EncryptedFile,
};

pub fn decrypt(
    file: EncryptedFile,
    secret: &[u8; 32],
    dir: &Path,
    file_id: Uuid,
    recipient: Uuid,
) -> ApiResult<Vec<u8>> {
    // check the tag first so altered data never reaches rsa decryption
    envelope_mac(
        secret,
        file_id,
        recipient,
        &file.encrypted_aes_key,
        &file.iv,
        &file.encrypted_file,
    )
    .verify_slice(&file.integrity_tag)
    .map_err(HttpError::internal)?;
    let key = keys::private_key(dir, recipient)?;
    let aes_key = Zeroizing::new(
        key.decrypt_blinded(&mut SysRng, Pkcs1v15Encrypt, &file.encrypted_aes_key)
            .map_err(HttpError::internal)?,
    );
    cbc::Decryptor::<Aes256>::new_from_slices(&aes_key, &file.iv)
        .map_err(HttpError::internal)?
        .decrypt_padded_vec_mut::<Pkcs7>(&file.encrypted_file)
        .map_err(HttpError::internal)
}
