import { checkDeploymentEnv } from "@/config/deployment-env";

// Runs once when the Next.js server starts. A production server with missing required
// configuration stops immediately with the variable names, instead of failing per request.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const production = process.env.NODE_ENV === "production";
  const { errors, warnings } = checkDeploymentEnv(process.env, production);
  for (const warning of warnings) console.warn(`[config] ${warning}`);
  if (errors.length) {
    const message = `[config] Invalid deployment configuration: ${errors.join("; ")}`;
    if (production && process.env.SKIP_ENV_VALIDATION !== "true") throw new Error(message);
    console.warn(message);
  }
}
