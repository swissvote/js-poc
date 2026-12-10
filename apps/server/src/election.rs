//! Election state and rules, independent of the transport.

use std::collections::HashSet;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use futures::future::{BoxFuture, FutureExt, Shared};
use orpc::{ErrorCode, ORPCError};
use sha2::{Digest, Sha256};
use swissvote_protocol::{self as protocol, PublicKey, SecretKey};
use tokio::sync::broadcast;

use crate::api::{ElectionEvent, ElectionInfo, ElectionStatus, LedgerEntry, Receipt, TallyResult};

type PendingTally = Shared<BoxFuture<'static, Result<TallyResult, String>>>;

struct Election {
    id: String,
    title: String,
    secret_key: Arc<SecretKey>,
    public_key: PublicKey,
    /// Per-election secret: voter tags are unlinkable across elections and to the raw voter digest.
    tag_key: [u8; 32],
    opened_at: f64,
    closed_at: Option<f64>,
    ledger: Vec<LedgerEntry>,
    tags: HashSet<String>,
    result: Option<PendingTally>,
}

impl Election {
    fn new(title: String) -> Result<Self, ORPCError> {
        let (secret_key, public_key) = protocol::generate_key_pair().map_err(internal)?;
        let mut id = [0u8; 16];
        id.copy_from_slice(&protocol::random_secret().map_err(internal)?[..16]);
        Ok(Self {
            id: protocol::to_hex(&id),
            title,
            secret_key: Arc::new(secret_key),
            public_key,
            tag_key: protocol::random_secret().map_err(internal)?,
            opened_at: now(),
            closed_at: None,
            ledger: Vec::new(),
            tags: HashSet::new(),
            result: None,
        })
    }

    fn info(&self) -> ElectionInfo {
        ElectionInfo {
            id: self.id.clone(),
            title: self.title.clone(),
            public_key: self.public_key.to_base64(),
            fingerprint: self.public_key.fingerprint(),
            algorithm: protocol::ALGORITHM.into(),
            status: if self.closed_at.is_some() {
                ElectionStatus::Closed
            } else {
                ElectionStatus::Open
            },
            opened_at: self.opened_at,
            closed_at: self.closed_at,
            turnout: self.ledger.len() as u32,
        }
    }
}

/// Shared server state: the current election plus the live event feed.
pub struct Service {
    election: Mutex<Election>,
    events: broadcast::Sender<ElectionEvent>,
    default_title: String,
    /// Trustee token for close/reset. `None` = demo mode: anyone may close the polls.
    admin_token: Option<String>,
}

pub type AppState = Arc<Service>;

pub fn now() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as f64)
        .unwrap_or_default()
}

pub fn defined(code: &str, status: u16, message: &str) -> ORPCError {
    let mut e = ORPCError::new(ErrorCode::Custom(code.into()), message).with_status(status);
    e.defined = true;
    e
}

fn internal(e: impl std::fmt::Display) -> ORPCError {
    ORPCError::internal_server_error(e.to_string())
}

fn unauthorized() -> ORPCError {
    let mut e = ORPCError::unauthorized("Trustee token required.");
    e.defined = true;
    e
}

/// Constant-time comparison of two secrets of any length.
fn same_secret(a: &str, b: &str) -> bool {
    let (x, y) = (Sha256::digest(a.as_bytes()), Sha256::digest(b.as_bytes()));
    x.iter()
        .zip(y.iter())
        .fold(0u8, |acc, (p, q)| acc | (p ^ q))
        == 0
}

impl Service {
    pub fn new(
        default_title: impl Into<String>,
        admin_token: Option<String>,
    ) -> Result<AppState, ORPCError> {
        let default_title = default_title.into();
        Ok(Arc::new(Self {
            election: Mutex::new(Election::new(default_title.clone())?),
            events: broadcast::channel(1024).0,
            default_title,
            admin_token,
        }))
    }

    fn lock(&self) -> MutexGuard<'_, Election> {
        // A panic while holding the lock leaves the state consistent (every mutation is a single step).
        self.election.lock().unwrap_or_else(|p| p.into_inner())
    }

    pub fn subscribe(&self) -> broadcast::Receiver<ElectionEvent> {
        self.events.subscribe()
    }

    fn publish(&self, event: ElectionEvent) {
        let _ = self.events.send(event); // no subscribers is fine
    }

    pub fn demo_mode(&self) -> bool {
        self.admin_token.is_none()
    }

    fn check_trustee(&self, token: Option<&str>) -> Result<(), ORPCError> {
        match (&self.admin_token, token) {
            (None, _) => Ok(()),
            (Some(expected), Some(given)) if same_secret(expected, given) => Ok(()),
            _ => Err(unauthorized()),
        }
    }

    pub fn info(&self) -> ElectionInfo {
        self.lock().info()
    }

    pub fn cast(
        &self,
        election_id: &str,
        voter_hash: &str,
        ciphertext: &str,
    ) -> Result<Receipt, ORPCError> {
        if voter_hash.len() != 64
            || !voter_hash
                .bytes()
                .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
        {
            return Err(ORPCError::bad_request(
                "voterHash must be 64 lowercase hex chars",
            ));
        }
        protocol::check_ballot(ciphertext).map_err(|e| ORPCError::bad_request(e.to_string()))?;
        let receipt =
            protocol::receipt(ciphertext).map_err(|e| ORPCError::bad_request(e.to_string()))?;

        // Checks and append happen under one lock: no ballot can slip in after close or be counted twice.
        let entry = {
            let mut e = self.lock();
            if e.id != election_id {
                return Err(defined(
                    "WRONG_ELECTION",
                    409,
                    "The ballot was sealed for a different election.",
                ));
            }
            if e.closed_at.is_some() {
                return Err(defined("ELECTION_CLOSED", 409, "The polls are closed."));
            }
            let voter_tag = protocol::voter_tag(&e.tag_key, voter_hash);
            if !e.tags.insert(voter_tag.clone()) {
                return Err(defined(
                    "ALREADY_VOTED",
                    409,
                    "This voter has already cast a ballot.",
                ));
            }
            let entry = LedgerEntry {
                seq: e.ledger.len() as u32 + 1,
                voter_tag,
                ciphertext: ciphertext.into(),
                cast_at: now(),
            };
            e.ledger.push(entry.clone());
            entry
        };
        self.publish(ElectionEvent::Ballot {
            entry: entry.clone(),
        });
        Ok(Receipt {
            seq: entry.seq,
            voter_tag: entry.voter_tag,
            ciphertext: entry.ciphertext,
            cast_at: entry.cast_at,
            receipt,
        })
    }

    pub fn ledger(&self, after: u32) -> (String, Vec<LedgerEntry>) {
        let e = self.lock();
        let from = (after as usize).min(e.ledger.len());
        (e.id.clone(), e.ledger[from..].to_vec())
    }

    pub async fn close(&self, token: Option<&str>) -> Result<TallyResult, ORPCError> {
        self.check_trustee(token)?;
        let (pending, closed_at) = {
            let mut e = self.lock();
            if e.closed_at.is_some() {
                return Err(defined(
                    "ELECTION_CLOSED",
                    409,
                    "The polls are already closed.",
                ));
            }
            let closed_at = now();
            e.closed_at = Some(closed_at);
            let ciphertexts: Vec<String> = e.ledger.iter().map(|l| l.ciphertext.clone()).collect();
            let sk = e.secret_key.clone();
            let pending: PendingTally = async move {
                tokio::task::spawn_blocking(move || {
                    let t0 = Instant::now();
                    let t = protocol::tally(&sk, ciphertexts.iter().map(String::as_str));
                    TallyResult::from_tally(t, t0.elapsed().as_secs_f64() * 1000.0)
                })
                .await
                .map_err(|e| e.to_string())
            }
            .boxed()
            .shared();
            e.result = Some(pending.clone());
            (pending, closed_at)
        };
        self.publish(ElectionEvent::Closed { closed_at });
        pending.await.map_err(internal)
    }

    pub async fn results(&self) -> Result<TallyResult, ORPCError> {
        let pending = self.lock().result.clone().ok_or_else(|| {
            defined(
                "ELECTION_OPEN",
                409,
                "Results are sealed until the polls close.",
            )
        })?;
        pending.await.map_err(internal)
    }

    pub fn reset(
        &self,
        token: Option<&str>,
        title: Option<String>,
    ) -> Result<ElectionInfo, ORPCError> {
        self.check_trustee(token)?;
        let title = title
            .map(|t| t.trim().to_owned())
            .filter(|t| !t.is_empty())
            .unwrap_or_else(|| self.default_title.clone());
        if title.chars().count() > 120 {
            return Err(ORPCError::bad_request("title: at most 120 characters"));
        }
        let fresh = Election::new(title)?;
        let info = fresh.info();
        *self.lock() = fresh;
        self.publish(ElectionEvent::Reset {
            id: info.id.clone(),
        });
        Ok(info)
    }
}
