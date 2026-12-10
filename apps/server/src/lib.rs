//! SwissVote tally server.
//!
//! While the polls are open the server stores ciphertexts only and never decrypts. Closing the polls
//! (trustee) adds up the ballots homomorphically and decrypts one total per option. State is in memory:
//! a restart is a new election.

pub mod api;
pub mod election;
pub mod events;
pub mod openapi;
