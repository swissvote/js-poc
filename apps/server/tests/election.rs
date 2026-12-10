use swissvote_protocol::{PublicKey, seal, voter_hash};
use swissvote_server::election::Service;

fn code(e: orpc::ORPCError) -> String {
    e.code.to_string()
}

fn ballot(svc: &Service, choice: &str) -> String {
    seal(
        &PublicKey::from_base64(&svc.info().public_key).unwrap(),
        choice,
    )
    .unwrap()
}

#[tokio::test]
async fn cast_close_and_tally() {
    let svc = Service::new("Test", None).unwrap();
    let id = svc.info().id;
    for (voter, choice) in [("ada", "A"), ("bob", "B"), ("cy", "A")] {
        let r = svc
            .cast(&id, &voter_hash(voter), &ballot(&svc, choice))
            .unwrap();
        assert_eq!(r.receipt.len(), 64);
    }
    assert_eq!(code(svc.results().await.unwrap_err()), "ELECTION_OPEN");

    let t = svc.close(None).await.unwrap();
    assert_eq!(
        (t.n, t.invalid, t.tally["A"], t.tally["B"], t.tally["C"]),
        (3, 0, 2, 1, 0)
    );
    assert_eq!(svc.results().await.unwrap().tally, t.tally);
    assert_eq!(code(svc.close(None).await.unwrap_err()), "ELECTION_CLOSED");
}

#[tokio::test]
async fn one_ballot_per_voter_and_election() {
    let svc = Service::new("Test", None).unwrap();
    let id = svc.info().id;
    svc.cast(&id, &voter_hash("ada"), &ballot(&svc, "A"))
        .unwrap();
    let again = svc
        .cast(&id, &voter_hash(" ada "), &ballot(&svc, "B"))
        .unwrap_err();
    assert_eq!(code(again), "ALREADY_VOTED");
    assert_eq!(
        code(
            svc.cast("other", &voter_hash("bob"), &ballot(&svc, "A"))
                .unwrap_err()
        ),
        "WRONG_ELECTION"
    );

    // Tags are HMACs, never the raw digest
    let (_, entries) = svc.ledger(0);
    assert_ne!(entries[0].voter_tag, voter_hash("ada"));
}

#[tokio::test]
async fn rejects_malformed_input() {
    let svc = Service::new("Test", None).unwrap();
    let id = svc.info().id;
    assert_eq!(
        code(svc.cast(&id, "XYZ", &ballot(&svc, "A")).unwrap_err()),
        "BAD_REQUEST"
    );
    assert_eq!(
        code(svc.cast(&id, &voter_hash("ada"), "AAAA").unwrap_err()),
        "BAD_REQUEST"
    );
    assert_eq!(svc.info().turnout, 0);
}

#[tokio::test]
async fn trustee_token_and_reset() {
    let svc = Service::new("Test", Some("s3cret".into())).unwrap();
    assert_eq!(code(svc.close(None).await.unwrap_err()), "UNAUTHORIZED");
    assert_eq!(
        code(svc.close(Some("wrong")).await.unwrap_err()),
        "UNAUTHORIZED"
    );
    assert_eq!(
        code(svc.reset(Some("nope"), None).unwrap_err()),
        "UNAUTHORIZED"
    );

    let before = svc.info();
    let after = svc.reset(Some("s3cret"), Some("Second".into())).unwrap();
    assert_ne!(before.id, after.id);
    assert_ne!(before.public_key, after.public_key);
    assert_eq!(after.title, "Second");
    assert!(svc.close(Some("s3cret")).await.is_ok());
}

#[tokio::test]
async fn ledger_paging_and_events() {
    let svc = Service::new("Test", None).unwrap();
    let mut rx = svc.subscribe();
    let id = svc.info().id;
    for v in ["a", "b", "c"] {
        svc.cast(&id, &voter_hash(v), &ballot(&svc, "C")).unwrap();
    }
    assert_eq!(
        svc.ledger(1).1.iter().map(|e| e.seq).collect::<Vec<_>>(),
        [2, 3]
    );
    assert!(svc.ledger(99).1.is_empty());
    let first = serde_json::to_value(rx.recv().await.unwrap()).unwrap();
    assert_eq!(first["type"], "ballot");
    assert_eq!(first["entry"]["seq"], 1);
}
