use std::collections::BTreeSet;

use swissvote_server::{api, openapi};

/// Regenerates `apps/web/src/bindings.ts`; CI fails if the committed file differs.
#[test]
fn export_ts_bindings() {
    let out = concat!(env!("CARGO_MANIFEST_DIR"), "/../web/src/bindings.ts");
    orpc_specta::export_ts(&api::router(), out).expect("export bindings");
}

#[test]
fn every_rest_route_is_documented() {
    let mut routed: BTreeSet<String> = api::router()
        .procedures()
        .values()
        .filter_map(|p| {
            Some(format!(
                "{} {}",
                p.route.method?.to_string().to_lowercase(),
                p.route.path.clone()?
            ))
        })
        .collect();
    routed.extend(openapi::EXTRA_PATHS.iter().map(|p| p.to_string()));

    let doc = openapi::spec();
    let documented: BTreeSet<String> = doc
        .paths
        .paths
        .iter()
        .flat_map(|(path, item)| {
            [
                ("get", &item.get),
                ("post", &item.post),
                ("put", &item.put),
                ("delete", &item.delete),
                ("patch", &item.patch),
            ]
            .into_iter()
            .filter(|(_, op)| op.is_some())
            .map(move |(m, _)| format!("{m} {path}"))
        })
        .collect();
    assert_eq!(
        routed, documented,
        "api::router() REST routes and openapi.rs paths differ"
    );
}
