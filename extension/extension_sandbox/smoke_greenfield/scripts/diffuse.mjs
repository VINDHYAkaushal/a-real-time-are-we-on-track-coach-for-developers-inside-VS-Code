import { touchMany } from "./_fs.mjs";

// Diffuse churn across many files (should reduce direction / convergence).
touchMany("noise", 18);

console.log("[smoke_greenfield] diffuse: touched 18 files");

