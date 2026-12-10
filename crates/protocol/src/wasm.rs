//! Browser bindings (feature `wasm`). Built with `wasm-pack` into `packages/protocol/pkg`.

use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::{PublicKey, SecretKey};

fn js(e: crate::Error) -> JsError {
    JsError::new(&e.to_string())
}

fn to_js<T: Serialize>(value: &T) -> Result<JsValue, JsError> {
    value
        .serialize(&serde_wasm_bindgen::Serializer::json_compatible())
        .map_err(|e| JsError::new(&e.to_string()))
}

/// An election's public key: seals ballots for it.
#[wasm_bindgen]
pub struct ElectionKey(PublicKey);

#[wasm_bindgen]
impl ElectionKey {
    #[wasm_bindgen(constructor)]
    pub fn new(public_key_b64: &str) -> Result<ElectionKey, JsError> {
        PublicKey::from_base64(public_key_b64).map(Self).map_err(js)
    }

    pub fn fingerprint(&self) -> String {
        self.0.fingerprint()
    }

    #[wasm_bindgen(js_name = toBase64)]
    pub fn to_base64(&self) -> String {
        self.0.to_base64()
    }

    /// Encrypts the choice ("A", "B" or "C"); returns the base64 ballot.
    pub fn seal(&self, choice: &str) -> Result<String, JsError> {
        crate::seal(&self.0, choice).map_err(js)
    }
}

#[wasm_bindgen(js_name = voterHash)]
pub fn voter_hash(voter_id: &str) -> String {
    crate::voter_hash(voter_id)
}

#[wasm_bindgen]
pub fn receipt(ciphertext_b64: &str) -> Result<String, JsError> {
    crate::receipt(ciphertext_b64).map_err(js)
}

/// Decrypts and counts, as the trustee. Returns `{ tally, n, invalid }`.
#[wasm_bindgen]
pub fn tally(secret_key_b64: &str, ciphertexts: Vec<String>) -> Result<JsValue, JsError> {
    let sk = SecretKey::from_base64(secret_key_b64).map_err(js)?;
    to_js(&crate::tally(&sk, ciphertexts.iter().map(String::as_str)))
}

/// `{ publicKey, secretKey }`, both base64.
#[wasm_bindgen(js_name = generateKeyPair)]
pub fn generate_key_pair() -> Result<JsValue, JsError> {
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct KeyPair {
        public_key: String,
        secret_key: String,
    }
    let (sk, pk) = crate::generate_key_pair().map_err(js)?;
    to_js(&KeyPair {
        public_key: pk.to_base64(),
        secret_key: sk.to_base64(),
    })
}

#[wasm_bindgen]
pub fn algorithm() -> String {
    crate::ALGORITHM.into()
}

#[wasm_bindgen]
pub fn options() -> Vec<String> {
    crate::OPTIONS.iter().map(|o| o.to_string()).collect()
}
