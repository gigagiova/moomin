// Adapter for the subset of D1 used in this game. Preview and tests each have
// an isolated in-memory database. Never import development code in the Worker.
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";

export function localEnv() {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  for (const name of readdirSync("drizzle")
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    db.exec(readFileSync("drizzle/" + name, "utf8"));
  }
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        bind(...args) {
          return {
            run: () => stmt.run(...args),
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
          };
        },
      };
    },
    batch(statements) {
      db.exec("BEGIN");
      try {
        const results = statements.map((stmt) => stmt.all());
        db.exec("COMMIT");
        return results;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
  const key = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  }).privateKey.export({ format: "jwk" });
  const publicKey = Buffer.concat([
    Buffer.of(4),
    Buffer.from(key.x, "base64url"),
    Buffer.from(key.y, "base64url"),
  ]).toString("base64url");
  const blobs = new Map();
  return {
    DB,
    BUCKET: {
      async get(k) {
        const bytes = blobs.get(k);
        return bytes ? { arrayBuffer: async () => bytes.slice().buffer } : null;
      },
      async put(k, bytes) {
        blobs.set(k, bytes.slice());
      },
      async delete(keys) {
        for (const k of [keys].flat()) blobs.delete(k);
      },
    },
    VALLEY_PUSH: JSON.stringify({
      publicKey,
      privateKey: key.d,
      subject: "https://example.org/",
    }),
  };
}
