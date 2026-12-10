//! `GET /api/election/events`: the live ledger feed as server-sent events.
//!
//! Each message is a JSON [`ElectionEvent`]. A client that falls more than 1024 events behind is
//! disconnected; it reconnects and resyncs from `GET /api/ledger`.

use std::convert::Infallible;
use std::time::Duration;

use axum::extract::State;
use axum::response::sse::{Event, KeepAlive, Sse};
use futures::stream::{self, Stream};

use crate::api::ElectionEvent;
use crate::election::AppState;

pub async fn stream(
    State(state): State<AppState>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let rx = state.subscribe();
    // Lagged or closed ends the stream: the client reconnects and resyncs.
    let events = stream::unfold(rx, |mut rx| async move {
        let event = rx.recv().await.ok()?;
        Some((Ok(to_sse(&event)), rx))
    });
    Sse::new(events).keep_alive(KeepAlive::new().interval(Duration::from_secs(15)))
}

fn to_sse(event: &ElectionEvent) -> Event {
    Event::default()
        .json_data(event)
        .unwrap_or_else(|_| Event::default().comment("unserialisable event"))
}
