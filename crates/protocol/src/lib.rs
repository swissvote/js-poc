//! SwissVote ballot protocol.
//!
//! A ballot is a vector of exponential-ElGamal ciphertexts over ristretto255, one per option, encrypting
//! `1` for the chosen option and `0` for the others. Ciphertexts add up: the sum of every ballot's
//! slot for option A decrypts to the number of votes for A, so the trustee decrypts one aggregate per
//! option instead of reading ballots.
//!
//! Until ballots carry zero-knowledge validity proofs (issue #8), nothing proves a ciphertext encrypts a
//! well-formed one-hot vector, so [`tally`] also decrypts each ballot to drop malformed ones. Once #8
//! lands, that per-ballot check is replaced by proof verification and only aggregates are decrypted.
//!
//! The same code runs on the server and, compiled to WebAssembly (feature `wasm`), in the browser.

use std::collections::BTreeMap;
use std::fmt;

use base64::{Engine, engine::general_purpose::STANDARD as B64};
use curve25519_dalek::{
    constants::RISTRETTO_BASEPOINT_TABLE as G,
    ristretto::{CompressedRistretto, RistrettoPoint},
    scalar::Scalar,
    traits::Identity,
};
use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[cfg(feature = "wasm")]
pub mod wasm;

pub const ALGORITHM: &str = "ElGamal · ristretto255 · SHA-256";

/// Ballot options, in slot order.
pub const OPTIONS: [&str; 3] = ["A", "B", "C"];

/// Encoded size of a sealed ballot: two compressed points per option.
pub const BALLOT_BYTES: usize = OPTIONS.len() * 64;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Error {
    Encoding(&'static str),
    UnknownOption(String),
    Randomness,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Error::Encoding(what) => write!(f, "invalid {what}"),
            Error::UnknownOption(o) => write!(f, "unknown option {o:?}"),
            Error::Randomness => f.write_str("no secure randomness available"),
        }
    }
}

impl std::error::Error for Error {}

pub type Result<T> = std::result::Result<T, Error>;

// ---- encoding helpers ----------------------------------------------------------------------------

pub fn to_hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn decode_b64(s: &str, what: &'static str) -> Result<Vec<u8>> {
    B64.decode(s.trim()).map_err(|_| Error::Encoding(what))
}

fn point(bytes: &[u8], what: &'static str) -> Result<RistrettoPoint> {
    CompressedRistretto::from_slice(bytes)
        .ok()
        .and_then(|c| c.decompress())
        .ok_or(Error::Encoding(what))
}

fn random_scalar() -> Result<Scalar> {
    // 64 uniform bytes reduced mod ℓ: bias below 2^-250
    let mut wide = [0u8; 64];
    getrandom::fill(&mut wide).map_err(|_| Error::Randomness)?;
    Ok(Scalar::from_bytes_mod_order_wide(&wide))
}

// ---- keys ----------------------------------------------------------------------------------------

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PublicKey(RistrettoPoint);

impl PublicKey {
    pub fn from_base64(s: &str) -> Result<Self> {
        point(&decode_b64(s, "public key")?, "public key").map(Self)
    }

    pub fn to_base64(&self) -> String {
        B64.encode(self.0.compress().as_bytes())
    }

    /// Short, human-checkable fingerprint: first 16 bytes of SHA-256(key), in groups of four hex digits.
    pub fn fingerprint(&self) -> String {
        let digest = Sha256::digest(self.0.compress().as_bytes());
        let (pairs, _) = digest[..16].as_chunks::<2>();
        pairs
            .iter()
            .map(|[a, b]| format!("{a:02X}{b:02X}"))
            .collect::<Vec<_>>()
            .join(" ")
    }
}

/// The trustee's decryption key. Zeroed on drop.
pub struct SecretKey(Scalar);

impl Drop for SecretKey {
    fn drop(&mut self) {
        zeroize::Zeroize::zeroize(&mut self.0);
    }
}

impl SecretKey {
    pub fn generate() -> Result<Self> {
        random_scalar().map(Self)
    }

    pub fn from_base64(s: &str) -> Result<Self> {
        let bytes: [u8; 32] = decode_b64(s, "secret key")?
            .try_into()
            .map_err(|_| Error::Encoding("secret key"))?;
        Option::from(Scalar::from_canonical_bytes(bytes))
            .map(Self)
            .ok_or(Error::Encoding("secret key"))
    }

    pub fn to_base64(&self) -> String {
        B64.encode(self.0.as_bytes())
    }

    pub fn public_key(&self) -> PublicKey {
        PublicKey(&self.0 * G)
    }

    fn decrypt(&self, c: &Ciphertext) -> RistrettoPoint {
        c.c2 - self.0 * c.c1
    }
}

// ---- ciphertexts ---------------------------------------------------------------------------------

/// Exponential ElGamal: Enc(m) = (rG, mG + rY).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Ciphertext {
    c1: RistrettoPoint,
    c2: RistrettoPoint,
}

impl Ciphertext {
    fn encrypt(pk: &PublicKey, m: u64) -> Result<Self> {
        let r = random_scalar()?;
        Ok(Self {
            c1: &r * G,
            c2: &Scalar::from(m) * G + r * pk.0,
        })
    }

    fn zero() -> Self {
        Self {
            c1: RistrettoPoint::identity(),
            c2: RistrettoPoint::identity(),
        }
    }

    fn add(&self, other: &Self) -> Self {
        Self {
            c1: self.c1 + other.c1,
            c2: self.c2 + other.c2,
        }
    }
}

/// One encrypted slot per option.
#[derive(Clone, Debug, PartialEq, Eq)]
struct Ballot([Ciphertext; OPTIONS.len()]);

impl Ballot {
    fn to_bytes(&self) -> Vec<u8> {
        self.0
            .iter()
            .flat_map(|c| [c.c1.compress().to_bytes(), c.c2.compress().to_bytes()])
            .flatten()
            .collect()
    }

    fn from_bytes(bytes: &[u8]) -> Result<Self> {
        if bytes.len() != BALLOT_BYTES {
            return Err(Error::Encoding("ballot length"));
        }
        let mut slots = [Ciphertext::zero(); OPTIONS.len()];
        for (slot, chunk) in slots.iter_mut().zip(bytes.as_chunks::<64>().0) {
            *slot = Ciphertext {
                c1: point(&chunk[..32], "ballot")?,
                c2: point(&chunk[32..], "ballot")?,
            };
        }
        Ok(Self(slots))
    }
}

/// Parses and validates a base64 ballot without decrypting it: right length, every point on the curve.
pub fn check_ballot(ciphertext_b64: &str) -> Result<()> {
    Ballot::from_bytes(&decode_b64(ciphertext_b64, "ballot")?).map(|_| ())
}

/// Client side: encrypt a one-hot vector for `choice` under the election key. Returns base64.
pub fn seal(pk: &PublicKey, choice: &str) -> Result<String> {
    let index = OPTIONS
        .iter()
        .position(|o| *o == choice)
        .ok_or_else(|| Error::UnknownOption(choice.to_owned()))?;
    let mut slots = [Ciphertext::zero(); OPTIONS.len()];
    for (i, slot) in slots.iter_mut().enumerate() {
        *slot = Ciphertext::encrypt(pk, u64::from(i == index))?;
    }
    Ok(B64.encode(Ballot(slots).to_bytes()))
}

// ---- digests -------------------------------------------------------------------------------------

/// SHA-256 commitment of the voter id (trimmed): the only identity that leaves the device.
pub fn voter_hash(voter_id: &str) -> String {
    to_hex(&Sha256::digest(voter_id.trim().as_bytes()))
}

/// Inclusion receipt: SHA-256 of the ballot bytes.
pub fn receipt(ciphertext_b64: &str) -> Result<String> {
    Ok(to_hex(&Sha256::digest(decode_b64(
        ciphertext_b64,
        "ballot",
    )?)))
}

/// Server side: HMAC-SHA256(per-election secret, voter digest). Detects double votes without storing
/// the digest, and is unlinkable to the voter id without the secret.
pub fn voter_tag(secret: &[u8; 32], voter_hash: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret).expect("HMAC accepts any key length");
    mac.update(voter_hash.as_bytes());
    to_hex(&mac.finalize().into_bytes())
}

/// 32 random bytes, e.g. for [`voter_tag`] secrets.
pub fn random_secret() -> Result<[u8; 32]> {
    let mut key = [0u8; 32];
    getrandom::fill(&mut key).map_err(|_| Error::Randomness)?;
    Ok(key)
}

// ---- tally ---------------------------------------------------------------------------------------

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tally {
    /// Votes per option; every option is present.
    pub tally: BTreeMap<String, u64>,
    pub n: u64,
    /// Ballots that did not parse or did not encrypt exactly one vote.
    pub invalid: u64,
}

/// Trustee side: add up the valid ballots slot by slot and decrypt one aggregate per option.
pub fn tally<'a>(sk: &SecretKey, ciphertexts: impl IntoIterator<Item = &'a str>) -> Tally {
    let one = &Scalar::ONE * G;
    let zero = RistrettoPoint::identity();

    let mut sums = [Ciphertext::zero(); OPTIONS.len()];
    let (mut n, mut valid) = (0u64, 0u64);
    for c in ciphertexts {
        n += 1;
        let Ok(ballot) = decode_b64(c, "ballot").and_then(|b| Ballot::from_bytes(&b)) else {
            continue;
        };
        // Interim well-formedness check (see module docs): each slot is 0 or 1, exactly one is 1.
        let plain: Vec<_> = ballot.0.iter().map(|s| sk.decrypt(s)).collect();
        let well_formed = plain.iter().all(|m| *m == zero || *m == one)
            && plain.iter().filter(|m| **m == one).count() == 1;
        if !well_formed {
            continue;
        }
        valid += 1;
        for (sum, slot) in sums.iter_mut().zip(&ballot.0) {
            *sum = sum.add(slot);
        }
    }

    let tally = OPTIONS
        .iter()
        .zip(&sums)
        .map(|(o, sum)| (o.to_string(), discrete_log(sk.decrypt(sum), valid)))
        .collect();
    Tally {
        tally,
        n,
        invalid: n - valid,
    }
}

/// Smallest k ≤ max with kG = m. Counts are bounded by the number of valid ballots, so a linear walk is
/// enough for a demo; a national count would use baby-step giant-step.
fn discrete_log(m: RistrettoPoint, max: u64) -> u64 {
    let g = &Scalar::ONE * G;
    let mut acc = RistrettoPoint::identity();
    for k in 0..=max {
        if acc == m {
            return k;
        }
        acc += g;
    }
    unreachable!("aggregate of {max} valid ballots decrypts to at most {max}")
}

/// A fresh election key pair, both halves base64.
pub fn generate_key_pair() -> Result<(SecretKey, PublicKey)> {
    let sk = SecretKey::generate()?;
    let pk = sk.public_key();
    Ok((sk, pk))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn keys() -> (SecretKey, PublicKey) {
        generate_key_pair().unwrap()
    }

    #[test]
    fn seal_and_tally() {
        let (sk, pk) = keys();
        let votes = ["A", "B", "A", "C", "A", "B"];
        let sealed: Vec<_> = votes.iter().map(|v| seal(&pk, v).unwrap()).collect();
        let t = tally(&sk, sealed.iter().map(String::as_str));
        assert_eq!((t.n, t.invalid), (6, 0));
        assert_eq!(
            t.tally,
            BTreeMap::from([("A".into(), 3), ("B".into(), 2), ("C".into(), 1)])
        );
    }

    #[test]
    fn empty_tally_lists_every_option() {
        let (sk, _) = keys();
        let t = tally(&sk, []);
        assert_eq!(t.tally.len(), OPTIONS.len());
        assert!(t.tally.values().all(|v| *v == 0));
    }

    #[test]
    fn ballots_are_randomised_and_sized() {
        let (_, pk) = keys();
        let (a, b) = (seal(&pk, "A").unwrap(), seal(&pk, "A").unwrap());
        assert_ne!(a, b);
        assert_eq!(B64.decode(&a).unwrap().len(), BALLOT_BYTES);
        assert!(check_ballot(&a).is_ok());
        assert_eq!(seal(&pk, "D"), Err(Error::UnknownOption("D".into())));
    }

    #[test]
    fn malformed_ballots_are_invalid_not_counted() {
        let (sk, pk) = keys();
        // Two votes in one ballot, and a ballot worth 5 votes for A: both well-encoded, both malformed.
        let double = Ballot([
            Ciphertext::encrypt(&pk, 1).unwrap(),
            Ciphertext::encrypt(&pk, 1).unwrap(),
            Ciphertext::encrypt(&pk, 0).unwrap(),
        ]);
        let stuffed = Ballot([
            Ciphertext::encrypt(&pk, 5).unwrap(),
            Ciphertext::encrypt(&pk, 0).unwrap(),
            Ciphertext::encrypt(&pk, 0).unwrap(),
        ]);
        let other_key = seal(&keys().1, "A").unwrap();
        let ballots = [
            seal(&pk, "B").unwrap(),
            B64.encode(double.to_bytes()),
            B64.encode(stuffed.to_bytes()),
            other_key,
            "not base64!".into(),
            B64.encode([7u8; BALLOT_BYTES]),
        ];
        let t = tally(&sk, ballots.iter().map(String::as_str));
        assert_eq!((t.n, t.invalid), (6, 5));
        assert_eq!(t.tally["B"], 1);
        assert_eq!(t.tally["A"], 0);
    }

    #[test]
    fn keys_round_trip() {
        let (sk, pk) = keys();
        let sk2 = SecretKey::from_base64(&sk.to_base64()).unwrap();
        assert_eq!(sk2.public_key(), pk);
        assert_eq!(PublicKey::from_base64(&pk.to_base64()).unwrap(), pk);
        assert_eq!(pk.fingerprint().len(), 39);
        assert!(PublicKey::from_base64("AAAA").is_err());
    }

    #[test]
    fn digests() {
        // SHA-256("abc"), and trimming
        let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        assert_eq!(voter_hash("  abc \n"), abc);
        let tag = voter_tag(&[1; 32], abc);
        assert_eq!(tag.len(), 64);
        assert_ne!(tag, voter_tag(&[2; 32], abc));
        assert_eq!(receipt("YWJj").unwrap(), abc);
    }
}
