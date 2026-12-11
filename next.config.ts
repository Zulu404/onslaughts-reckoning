import { execSync } from "node:child_process";
import type { NextConfig } from "next";

/**
 * One id per deploy. A page left open across a deploy still points at the
 * old build's server actions; with an id set, Next.js notices the mismatch
 * and reloads the page instead of crashing with "This page couldn't load".
 *
 * Stored in the environment on first read so the build's worker processes,
 * which load this file again, all agree on the same value.
 */
function deploymentId(): string {
  if (!process.env.NEXT_DEPLOYMENT_ID) {
    let id: string;
    try {
      id = execSync("git rev-parse --short=12 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
        .toString()
        .trim();
    } catch {
      id = "";
    }
    // Hostinger may build from a copy without git history; a timestamp still
    // changes on every build, which is all that matters here.
    process.env.NEXT_DEPLOYMENT_ID = `or-${id || Date.now().toString(36)}`;
  }
  return process.env.NEXT_DEPLOYMENT_ID;
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  deploymentId: deploymentId(),
};

export default nextConfig;
