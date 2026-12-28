// Starts a project-local single-node replica set on port 27018 for development.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const dataDir = path.resolve(import.meta.dirname, "../.mongo-data");
fs.mkdirSync(dataDir, { recursive: true });

// Finds mongod on Windows when it is not on PATH
const findMongod = () => {
  const root = "C:/Program Files/MongoDB/Server";
  if (process.platform === "win32" && fs.existsSync(root)) {
    const versions = fs.readdirSync(root).sort().reverse();
    for (const version of versions) {
      const exe = path.join(root, version, "bin/mongod.exe");
      if (fs.existsSync(exe)) return exe;
    }
  }
  return "mongod";
};

const mongod = spawn(findMongod(), ["--replSet", "rs0", "--port", "27018", "--bind_ip", "127.0.0.1", "--dbpath", dataDir, "--logpath", path.join(dataDir, "mongod.log"), "--logappend"], { stdio: "inherit" });
mongod.on("exit", (code) => process.exit(code ?? 0));
process.on("SIGINT", () => mongod.kill());

// Initiates the replica set the first time it runs
const initiate = async () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      const connection = await mongoose.createConnection("mongodb://127.0.0.1:27018/admin?directConnection=true", { serverSelectionTimeoutMS: 1000 }).asPromise();
      try {
        await connection.db.command({ replSetInitiate: { _id: "rs0", members: [{ _id: 0, host: "127.0.0.1:27018" }] } });
      } catch (error) {
        if (error.codeName !== "AlreadyInitialized") throw error;
      }
      await connection.close();
      console.log("Local replica set ready: mongodb://127.0.0.1:27018/?replicaSet=rs0");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  console.error("Could not start the local replica set");
};

initiate();
