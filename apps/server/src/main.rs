use std::time::Duration;

use axum::{Json, Router, routing::get};
use orpc_axum::OpenAPIConfig;
use swissvote_server::{api, election::Service, events, openapi};
use tower_http::cors::{AllowOrigin, Any, CorsLayer};
use tower_http::{compression::CompressionLayer, trace::TraceLayer};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,tower_http=info".into()),
        )
        .with_ansi(std::io::IsTerminal::is_terminal(&std::io::stdout()))
        .init();

    let env = |k: &str| std::env::var(k).ok().filter(|v| !v.is_empty());
    let version = env("GIT_VERSION").unwrap_or_else(|| "dev".into());
    let title = env("ELECTION_TITLE").unwrap_or_else(|| "Federal popular vote · live".into());
    let state = Service::new(title, env("ADMIN_TOKEN")).map_err(|e| anyhow::anyhow!("{e}"))?;
    if state.demo_mode() {
        tracing::warn!("ADMIN_TOKEN unset: demo mode, anyone can close or reset the election");
    }

    let ctx = {
        let state = state.clone();
        move |_: &http::request::Parts| state.clone()
    };

    let rest = Router::new()
        .route("/election/events", get(events::stream))
        .route("/openapi.json", get(openapi::openapi_json))
        .route("/docs", get(openapi::scalar))
        .with_state(state.clone())
        .fallback_service(orpc_axum::into_openapi_router(
            api::router(),
            ctx.clone(),
            OpenAPIConfig::default(),
        ));

    let health = {
        let state = state.clone();
        move || async move {
            Json(serde_json::json!({ "ok": true, "version": version, "election": state.info() }))
        }
    };

    // The web app is usually same-origin (Vite proxy, or a reverse proxy); CORS_ORIGIN opens it to another one.
    let cors = match env("CORS_ORIGIN").as_deref() {
        None | Some("*") => CorsLayer::new().allow_origin(Any),
        Some(origin) => CorsLayer::new().allow_origin(AllowOrigin::exact(origin.parse()?)),
    }
    .allow_methods(Any)
    .allow_headers(Any)
    .max_age(Duration::from_secs(3600));

    let app = Router::new()
        .nest("/rpc", orpc_axum::into_router(api::router(), ctx))
        .nest("/api", rest)
        .route("/health", get(health))
        .layer(cors)
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http());

    let port = env("PORT").unwrap_or_else(|| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await?;
    tracing::info!("SwissVote tally server on http://localhost:{port}/api (docs: /api/docs)");
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown())
        .await?;
    Ok(())
}

async fn shutdown() {
    let _ = tokio::signal::ctrl_c().await;
}
