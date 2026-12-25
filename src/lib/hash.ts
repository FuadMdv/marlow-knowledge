import { createHash } from "node:crypto";

export const hash = (text: string) => createHash("sha256").update(text).digest("hex");
export const shortHash = (text: string) => hash(text).slice(0, 12);
