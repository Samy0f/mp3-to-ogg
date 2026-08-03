import { Database } from "bun:sqlite";

const db = new Database("data/databse.sqlite", { create: true });

export { db };
