//! OpenAPI document for the REST surface (`/api`), and the Scalar reference at `/api/docs`.
//!
//! orpc-axum serves the routes but does not describe them: each routed procedure gets a doc stub here, and
//! `tests/contract.rs` fails when the two drift apart.

use axum::{Json, response::Html};
use utoipa::OpenApi;

use crate::api::{
    CastInput, ElectionEvent, ElectionInfo, ElectionStatus, LedgerEntry, LedgerPage, Receipt,
    ResetInput, TallyResult, TrusteeInput,
};

#[derive(OpenApi)]
#[openapi(
    info(
        title = "SwissVote tally server",
        description = "While the polls are open the server stores ElGamal ciphertexts only. Closing the polls adds them up and decrypts one total per option."
    ),
    servers((url = "/api")),
    paths(election_get, election_close, election_reset, election_events, ballots_cast, ledger_list, results_get),
    components(schemas(
        ElectionInfo, ElectionStatus, LedgerEntry, LedgerPage, Receipt, TallyResult, ElectionEvent, TrusteeInput,
        ResetInput, CastInput
    )),
)]
pub struct ApiDoc;

#[utoipa::path(get, path = "/election", tag = "Election", summary = "Current election",
    responses((status = 200, body = ElectionInfo)))]
#[allow(dead_code)]
fn election_get() {}

#[utoipa::path(post, path = "/election/close", tag = "Trustee", summary = "Close the polls and tally",
    request_body = TrusteeInput,
    responses((status = 200, body = TallyResult), (status = 401, description = "UNAUTHORIZED"),
        (status = 409, description = "ELECTION_CLOSED")))]
#[allow(dead_code)]
fn election_close() {}

#[utoipa::path(post, path = "/election/reset", tag = "Trustee", summary = "Start a new election with a fresh key",
    request_body = ResetInput,
    responses((status = 200, body = ElectionInfo), (status = 401, description = "UNAUTHORIZED")))]
#[allow(dead_code)]
fn election_reset() {}

#[utoipa::path(get, path = "/election/events", tag = "Election",
    summary = "Live ledger events (server-sent events, JSON ElectionEvent per message). Turnout only, never results.",
    responses((status = 200, content_type = "text/event-stream", body = ElectionEvent)))]
#[allow(dead_code)]
fn election_events() {}

#[utoipa::path(post, path = "/ballots", tag = "Ballots", summary = "Cast a sealed ballot",
    request_body = CastInput,
    responses((status = 200, body = Receipt), (status = 400, description = "Malformed digest or ballot"),
        (status = 409, description = "ALREADY_VOTED, ELECTION_CLOSED or WRONG_ELECTION")))]
#[allow(dead_code)]
fn ballots_cast() {}

#[utoipa::path(get, path = "/ledger", tag = "Ledger", summary = "The public bulletin board",
    params(("after" = Option<u32>, Query, description = "Return entries after this sequence number")),
    responses((status = 200, body = LedgerPage)))]
#[allow(dead_code)]
fn ledger_list() {}

#[utoipa::path(get, path = "/results", tag = "Results", summary = "Final tally, available once the polls close",
    responses((status = 200, body = TallyResult), (status = 409, description = "ELECTION_OPEN")))]
#[allow(dead_code)]
fn results_get() {}

/// Paths served outside the oRPC router (see `main.rs`).
pub const EXTRA_PATHS: &[&str] = &["get /election/events"];

pub fn spec() -> utoipa::openapi::OpenApi {
    let mut doc = ApiDoc::openapi();
    doc.info.version = std::env::var("GIT_VERSION")
        .ok()
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "dev".into());
    doc
}

pub async fn openapi_json() -> Json<utoipa::openapi::OpenApi> {
    Json(spec())
}

pub async fn scalar() -> Html<&'static str> {
    Html(
        r#"<!doctype html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>SwissVote API</title></head>
<body><div id="app"></div>
<script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference@1"></script>
<script>Scalar.createApiReference('#app', { url: '/api/openapi.json' })</script>
</body></html>"#,
    )
}
