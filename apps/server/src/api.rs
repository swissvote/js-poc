//! The API: wire types and the one router mounted twice, as oRPC under `/rpc` (typed client for the web
//! app, see `apps/web/src/bindings.ts`) and as REST under `/api`. Live events are SSE, in [`crate::events`].

use std::collections::BTreeMap;

use orpc::*;
use orpc_specta::{Type, specta};
use serde::{Deserialize, Deserializer, Serialize};
use utoipa::ToSchema;

use crate::election::AppState;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "lowercase")]
pub enum ElectionStatus {
    Open,
    Closed,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct ElectionInfo {
    /// Changes whenever a new election is started.
    pub id: String,
    pub title: String,
    /// Base64 compressed ristretto255 point.
    pub public_key: String,
    /// SHA-256 of the public key, grouped. Clients should recompute it rather than trust it.
    pub fingerprint: String,
    pub algorithm: String,
    pub status: ElectionStatus,
    pub opened_at: f64,
    pub closed_at: Option<f64>,
    pub turnout: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LedgerEntry {
    pub seq: u32,
    /// HMAC-SHA256(per-election server secret, voter digest): unlinkable to the voter id without the secret.
    pub voter_tag: String,
    /// Base64 ballot: one ElGamal ciphertext per option.
    pub ciphertext: String,
    pub cast_at: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct Receipt {
    pub seq: u32,
    pub voter_tag: String,
    pub ciphertext: String,
    pub cast_at: f64,
    /// SHA-256 of the ballot bytes: look it up in the ledger to verify inclusion.
    pub receipt: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
pub struct TallyResult {
    /// Votes per option.
    pub tally: BTreeMap<String, u32>,
    pub n: u32,
    /// Ballots that did not parse or did not encrypt exactly one vote.
    pub invalid: u32,
    /// Milliseconds spent adding up and decrypting.
    pub dt: f64,
}

impl TallyResult {
    pub fn from_tally(t: swissvote_protocol::Tally, dt: f64) -> Self {
        let count = |v: u64| u32::try_from(v).unwrap_or(u32::MAX);
        Self {
            tally: t.tally.into_iter().map(|(k, v)| (k, count(v))).collect(),
            n: count(t.n),
            invalid: count(t.invalid),
            dt: (dt * 10.0).round() / 10.0,
        }
    }
}

/// SSE payloads on `GET /api/election/events`. Turnout only, never results.
#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(
    tag = "type",
    rename_all = "lowercase",
    rename_all_fields = "camelCase"
)]
pub enum ElectionEvent {
    Ballot { entry: LedgerEntry },
    Closed { closed_at: f64 },
    Reset { id: String },
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, ToSchema)]
pub struct TrusteeInput {
    /// Trustee token; not needed when the server runs in demo mode.
    #[serde(default)]
    pub token: Option<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, ToSchema)]
pub struct ResetInput {
    #[serde(default)]
    pub token: Option<String>,
    /// Title of the new election, at most 120 characters.
    #[serde(default)]
    pub title: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct CastInput {
    pub election_id: String,
    /// SHA-256 of the voter id, 64 lowercase hex characters.
    pub voter_hash: String,
    /// Base64 sealed ballot.
    pub ciphertext: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, Type, ToSchema)]
pub struct LedgerQuery {
    /// Return entries after this sequence number.
    #[serde(default, deserialize_with = "number_or_string")]
    pub after: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Type, ToSchema)]
#[serde(rename_all = "camelCase")]
pub struct LedgerPage {
    pub election_id: String,
    pub entries: Vec<LedgerEntry>,
}

/// REST query strings arrive as strings; the oRPC protocol sends numbers.
fn number_or_string<'de, D: Deserializer<'de>>(d: D) -> Result<u32, D::Error> {
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum N {
        Num(u32),
        Str(String),
    }
    match N::deserialize(d)? {
        N::Num(n) => Ok(n),
        N::Str(s) => s.parse().map_err(serde::de::Error::custom),
    }
}

pub fn router() -> Router<AppState> {
    router! {
        "election" => {
            "get" => os::<AppState>()
                .route(Route::get("/election"))
                .output(specta::<ElectionInfo>())
                .handler(|s: AppState, _: ()| async move { Ok::<_, ORPCError>(s.info()) }),
            "close" => os::<AppState>()
                .route(Route::post("/election/close"))
                .input(specta::<TrusteeInput>())
                .output(specta::<TallyResult>())
                .handler(|s: AppState, i: TrusteeInput| async move { s.close(i.token.as_deref()).await }),
            "reset" => os::<AppState>()
                .route(Route::post("/election/reset"))
                .input(specta::<ResetInput>())
                .output(specta::<ElectionInfo>())
                .handler(|s: AppState, i: ResetInput| async move { s.reset(i.token.as_deref(), i.title) }),
        },
        "ballots" => {
            "cast" => os::<AppState>()
                .route(Route::post("/ballots"))
                .input(specta::<CastInput>())
                .output(specta::<Receipt>())
                .handler(|s: AppState, i: CastInput| async move { s.cast(&i.election_id, &i.voter_hash, &i.ciphertext) }),
        },
        "ledger" => {
            "list" => os::<AppState>()
                .route(Route::get("/ledger"))
                .input(specta::<LedgerQuery>())
                .output(specta::<LedgerPage>())
                .handler(|s: AppState, i: LedgerQuery| async move {
                    let (election_id, entries) = s.ledger(i.after);
                    Ok::<_, ORPCError>(LedgerPage { election_id, entries })
                }),
        },
        "results" => {
            "get" => os::<AppState>()
                .route(Route::get("/results"))
                .output(specta::<TallyResult>())
                .handler(|s: AppState, _: ()| async move { s.results().await }),
        },
    }
}
