import { touchMany } from "./_fs.mjs";

// Diffuse churn across many files (should reduce direction / convergence).
touchMany("noise", 14);

console.log("[smoke_system_build] diffuse: touched 14 files");

