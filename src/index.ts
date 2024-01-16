import * as WebSocket from "ws";

import {
  base64ToArrayBuffer,
  exportPublicKey,
  generateKeyPair,
  tallyVote,
} from "./crypto-helper.js";

// global variables

const uidHashes: string[] = [];
const encryptedVotes: ArrayBuffer[] = [];

// end global variables

const main = async () => {
  const keyPair = await generateKeyPair();
  const publicKeyString = await exportPublicKey(keyPair.publicKey);
  const title = "My Vote";

  const wss = new WebSocket.WebSocketServer({ port: 8080 });

  // Keep track of all connected clients
  const clients: Set<WebSocket> = new Set();

  wss.on("connection", function connection(ws) {
    clients.add(ws as any);
    console.log("A new client connected!");
    ws.send(
      JSON.stringify({
        publicKey: publicKeyString,
        title,
        message: "connection initiated",
      })
    );

    ws.on("message", function incoming(message) {
      //console.log("received: %s", message);

      // Echo the message back to the client
      ws.send(`Server received: ${message}`);

      try {
        const jMessage = JSON.parse(message.toString());
        if ("uidHash" in jMessage && "encryptedVote" in jMessage) {
          ws.send("server received vote!");

          // check if already voted
          if (uidHashes.includes(jMessage.uidHash)) {
            console.warn("already voted");
            ws.send(JSON.stringify({ error: "voter already voted" }));
            return;
          }

          uidHashes.push(jMessage.uidHash);

          const encrypted = base64ToArrayBuffer(jMessage.encryptedVote);
          encryptedVotes.push(encrypted);

          // here return tally
          tallyVote(encryptedVotes, keyPair.privateKey).then((tally) => {
            Array.from(clients).forEach((client, i) => {
              client.send(JSON.stringify(tally));
            });
          });
        }
      } catch (err) {}
    });

    ws.on("close", () => console.log("Client disconnected"));
  });

  console.log("WebSocket server started on ws://localhost:8080");
};

main();
