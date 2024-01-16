import * as crypto from "crypto";

//console.log(WebSocket);

// global variables
export const tallyVote = async (
  encryptedVotes: ArrayBuffer[],
  privateKey: ArrayBuffer
) => {
  const t0 = new Date().getTime();

  const tally: { [k: string]: number } = {};
  const pvotes = encryptedVotes.map(async (encVote) => {
    return decryptWithPrivateKey(privateKey, encVote);
  });

  const votes = await Promise.all(pvotes);

  votes.forEach((vote) => {
    if (tally[vote]) {
      tally[vote]++;
    } else {
      tally[vote] = 1;
    }
  });

  const t1 = new Date().getTime();

  // console.log(votes.length, "votes cast", t1 - t0, "ms to tally votes");

  return { tally, n: votes.length, dt: t1 - t0 };
};

// Function to generate RSA key pair
export const generateKeyPair = async (): Promise<{
  publicKey: ArrayBuffer;
  privateKey: ArrayBuffer;
}> =>
  new Promise((resolve, reject) => {
    crypto.generateKeyPair(
      "rsa",
      {
        modulusLength: 2048, // Can be 1024, 2048, or 4096
        publicKeyEncoding: {
          type: "spki", // Recommended to be 'spki' for public key
          format: "pem", // 'pem' or 'der' format
        },
        privateKeyEncoding: {
          type: "pkcs8", // Recommended to be 'pkcs8' for private key
          format: "pem", // 'pem' or 'der' format
          cipher: "aes-256-cbc", // Optional encryption for private key
          passphrase, //: "your-secret-passphrase", // Optional passphrase for private key encryption
        },
      },
      (err, publicKey, privateKey) => {
        if (err) {
          reject(err);
        } else {
          resolve({ publicKey, privateKey } as any);
        }
      }
    );
  });

const passphrase = "yoursecxretpassppharse";

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  // Create a buffer from the base64 encoded string
  const buffer = Buffer.from(base64, "base64");

  // Convert the buffer to an ArrayBuffer
  const arrayBuffer = new Uint8Array(buffer).buffer;

  return arrayBuffer;
}

export const pemToBase64 = (pemKey: string) => {
  // Extract the base64 encoded part of the PEM formatted key
  const base64Key = pemKey
    .replace("-----BEGIN PUBLIC KEY-----", "")
    .replace("-----END PUBLIC KEY-----", "")
    .replace(/\s+/g, ""); // Remove spaces, newlines, etc.
  return base64Key;
};

const arrayBufferToBase64String = (buffer: ArrayBuffer): string =>
  pemToBase64(Buffer.from(buffer).toString());

export const exportPublicKey = async (
  publicKey: ArrayBuffer
): Promise<string> => {
  // Assuming publicKey is a PEM-encoded string or a Buffer
  // Convert it to Base64
  return arrayBufferToBase64String(publicKey);
};

function decryptWithPrivateKey(
  encryptedPrivateKey: ArrayBuffer,
  ciphertext: ArrayBuffer
) {
  const decryptedPrivateKey = crypto.createPrivateKey({
    key: encryptedPrivateKey as any,
    passphrase,
    format: "pem",
    type: "pkcs8",
  });

  // Convert your ArrayBuffer or Buffer to a Buffer if it's not already
  const bufferCiphertext = Buffer.from(ciphertext);

  // Decrypt the ciphertext
  const decrypted = crypto.privateDecrypt(
    {
      key: decryptedPrivateKey,
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: "sha256",
    },
    bufferCiphertext
  );

  return decrypted.toString();
}
