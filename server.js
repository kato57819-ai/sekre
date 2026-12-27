const http = require("http");
const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const DB_PATH = process.env.DB_PATH || path.join(ROOT, "sekre.sqlite");
const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS app_data (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    data TEXT NOT NULL
  );
`);

const getData = (key) => {
  const row = db.prepare("SELECT value FROM app_data WHERE key = ?").get(key);
  return row ? JSON.parse(row.value) : null;
};

const setData = (key, value) => {
  db.prepare(`
    INSERT INTO app_data (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, JSON.stringify(value));
};

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

const readJson = (request) => new Promise((resolve, reject) => {
  let body = "";
  request.on("data", (chunk) => {
    body += chunk;
    if (body.length > 30 * 1024 * 1024) {
      reject(new Error("Payload terlalu besar"));
      request.destroy();
    }
  });
  request.on("end", () => {
    try {
      resolve(body ? JSON.parse(body) : {});
    } catch (error) {
      reject(error);
    }
  });
});

const sendJson = (response, status, value) => {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(value));
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);

  if (url.pathname === "/api/data") {
    if (request.method === "GET") {
      return sendJson(response, 200, {
        documents: getData("documents") || [],
        meetings: getData("meetings") || []
      });
    }
  }

  if (url.pathname === "/api/documents" && request.method === "PUT") {
    try {
      const body = await readJson(request);
      setData("documents", body);
      return sendJson(response, 200, { success: true });
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }
  }

  if (url.pathname === "/api/meetings" && request.method === "PUT") {
    try {
      const body = await readJson(request);
      setData("meetings", body);
      return sendJson(response, 200, { success: true });
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }
  }

  if (url.pathname.startsWith("/api/attachments/")) {
    const id = decodeURIComponent(url.pathname.slice("/api/attachments/".length));

    if (request.method === "POST") {
      try {
        const body = await readJson(request);
        db.prepare(`
          INSERT INTO attachments (id, name, type, data) VALUES (?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET name = excluded.name, type = excluded.type, data = excluded.data
        `).run(id, body.name || "lampiran", body.type || "application/octet-stream", body.data || "");
        return sendJson(response, 200, { success: true });
      } catch (error) {
        return sendJson(response, 400, { error: error.message });
      }
    }

    if (request.method === "GET") {
      const row = db.prepare("SELECT name, type, data FROM attachments WHERE id = ?").get(id);
      if (!row) return sendJson(response, 404, { error: "Lampiran tidak ditemukan" });
      return sendJson(response, 200, row);
    }

    if (request.method === "DELETE") {
      db.prepare("DELETE FROM attachments WHERE id = ?").run(id);
      return sendJson(response, 200, { success: true });
    }
  }

  const requestPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(ROOT, requestPath));
  if (!filePath.startsWith(ROOT)) {
    response.writeHead(403);
    return response.end("Forbidden");
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      return response.end(error.code === "ENOENT" ? "Not Found" : "Server Error");
    }
    response.writeHead(200, {
      "Content-Type": types[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    response.end(content);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`SEKRE berjalan di http://localhost:${PORT}`);
});
