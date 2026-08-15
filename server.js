/*
  Dhoop reflector backend
  ------------------------
  Deploy this as its own small Railway service (separate from Farmanza's
  backend — this is a different product). GitHub repo -> Railway, same
  workflow you already use.

  Responsibilities:
  - Accepts a persistent WebSocket connection from the ESP32 bridge at /bridge
  - Exposes POST /api/move { "dir": "up"|"down"|"left"|"right" } which the
    app calls; forwards it to whichever bridge device is currently connected

  This assumes a single reflector bridge connected at a time, which matches
  a single-household device. If you ever have multiple reflectors, each
  bridge would identify itself with a deviceId and /api/move would need one
  too — not needed yet.
*/

const express = require("express");
const cors = require("cors");
const http = require("http");
const { WebSocketServer } = require("ws");

const app = express();
app.use(cors()); // tighten to your Netlify origin once you're comfortable, e.g. cors({ origin: "https://your-dhoop-site.netlify.app" })
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/bridge" });

let bridgeSocket = null;

wss.on("connection", (ws) => {
  console.log("Bridge device connected");
  bridgeSocket = ws;

  ws.on("message", (msg) => {
    console.log("From bridge:", msg.toString());
  });

  ws.on("close", () => {
    console.log("Bridge device disconnected");
    if (bridgeSocket === ws) bridgeSocket = null;
  });
});

app.get("/", (req, res) => {
  res.json({ status: "ok", bridgeConnected: !!bridgeSocket });
});

app.post("/api/move", (req, res) => {
  const { dir } = req.body || {};
  const valid = ["up", "down", "left", "right"];
  if (!valid.includes(dir)) {
    return res.status(400).json({ error: "dir must be one of up/down/left/right" });
  }
  if (!bridgeSocket) {
    return res.status(503).json({ error: "Reflector bridge is not connected" });
  }
  bridgeSocket.send(JSON.stringify({ cmd: "move", dir }));
  res.json({ ok: true, dir });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Dhoop backend listening on ${PORT}`));
