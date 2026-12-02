use aes::{
    Aes256,
    cipher::{BlockEncryptMut, KeyIvInit, block_padding::Pkcs7},
};
use getrandom::SysRng;
use hmac::{Hmac, Mac};
use rand::{RngCore, rngs::OsRng};
use rsa::Pkcs1v15Encrypt;
use sha2::Sha256;
use uuid::Uuid;
use zeroize::Zeroizing;

use crate::error::{ApiResult, HttpError};

pub struct Envelope {
    pub encrypted_aes_key: Vec<u8>,
    pub encrypted_file: Vec<u8>,
    pub iv: [u8; 16],
    pub integrity_tag: [u8; 32],
}

pub fn envelope_mac(
    secret: &[u8; 32],
    file_id: Uuid,
    recipient: Uuid,
    wrapped: &[u8],
    iv: &[u8],
    ciphertext: &[u8],
) -> Hmac<Sha256> {
    let mut mac = <Hmac<Sha256> as Mac>::new_from_slice(secret).expect("fixed HMAC key size");
    mac.update(b"SecureShare/file/v1");
    mac.update(file_id.as_bytes());
    mac.update(recipient.as_bytes());
    for field in [wrapped, iv, ciphertext] {
        mac.update(&(field.len() as u64).to_be_bytes());
        mac.update(field);
    }
    mac
}

pub fn encrypt(
    bytes: &[u8],
    public_key: &str,
    secret: &[u8; 32],
    file_id: Uuid,
    recipient: Uuid,
) -> ApiResult<Envelope> {
    let mut aes_key = Zeroizing::new([0; 32]);
    let mut iv = [0; 16];
    OsRng.fill_bytes(&mut *aes_key);
    OsRng.fill_bytes(&mut iv);
    let encrypted_file = cbc::Encryptor::<Aes256>::new((&*aes_key).into(), (&iv).into())
        .encrypt_padded_vec_mut::<Pkcs7>(bytes);
    let encrypted_aes_key = super::keys::public_key(public_key)?
        .encrypt(&mut SysRng, Pkcs1v15Encrypt, &*aes_key)
        .map_err(HttpError::internal)?;
    let integrity_tag = envelope_mac(
        secret,
        file_id,
        recipient,
        &encrypted_aes_key,
        &iv,
        &encrypted_file,
    )
    .finalize()
    .into_bytes()
    .into();
    Ok(Envelope {
        encrypted_aes_key,
        encrypted_file,
        iv,
        integrity_tag,
    })
}
