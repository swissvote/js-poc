// Core types for SwissVote POC

export interface SwiyuCredential {
  id: string;
  cantonCode: string;
  municipalityCode: string;
  isEligible: boolean;
  issuedAt: number;
  expiresAt: number;
}

export interface BlindedCredential {
  nullifier: string; // One-way hash, prevents double voting
  cantonCode: string;
  isEligible: boolean;
  proof: string; // Proof that this derives from valid credential
}

export interface EncryptedBallot {
  ciphertext: {
    c1: string; // ElGamal component
    c2: string; // ElGamal component
  };
  proof: ZKProof; // Proof ballot is well-formed
  nullifier: string;
  timestamp: number;
}

export interface ZKProof {
  // Simplified ZK proof structure
  commitment: string;
  challenge: string;
  response: string;
  publicInputs: string[];
}

export interface VoteReceipt {
  ballotHash: string;
  inclusionProof: string[];
  blockNumber: number;
  timestamp: number;
  cantonSignatures: Record<string, string>;
  merkleRoot: string; // Root at time of issuance
}

export interface BulletinBoardEntry {
  index: number;
  encryptedBallot: EncryptedBallot;
  merkleRoot: string;
  cantonSignatures: Record<string, string>;
  timestamp: number;
}

export interface ElectionConfig {
  electionId: string;
  title: string;
  options: string[];
  startTime: number;
  endTime: number;
  publicKey: string; // Threshold public key
  requiredCantons: number; // Threshold for consensus
}

export interface TallyResult {
  electionId: string;
  results: Record<string, number>;
  totalVotes: number;
  proof: ZKProof; // Proof of correct tally
  cantonSignatures: Record<string, string>;
}

export interface CantonNode {
  cantonCode: string;
  name: string;
  publicKey: string;
  endpoint: string;
}

export const CANTONS: Record<string, string> = {
  ZH: "Zürich",
  BE: "Bern",
  LU: "Luzern",
  UR: "Uri",
  SZ: "Schwyz",
  OW: "Obwalden",
  NW: "Nidwalden",
  GL: "Glarus",
  ZG: "Zug",
  FR: "Fribourg",
  SO: "Solothurn",
  BS: "Basel-Stadt",
  BL: "Basel-Landschaft",
  SH: "Schaffhausen",
  AR: "Appenzell Ausserrhoden",
  AI: "Appenzell Innerrhoden",
  SG: "St. Gallen",
  GR: "Graubünden",
  AG: "Aargau",
  TG: "Thurgau",
  TI: "Ticino",
  VD: "Vaud",
  VS: "Valais",
  NE: "Neuchâtel",
  GE: "Genève",
  JU: "Jura",
};
