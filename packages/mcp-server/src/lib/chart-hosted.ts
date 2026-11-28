import { GRAPHMYANYTHING_NPX_SYNC_CMD } from "./npx-package.js";

export function chartShareRequiresSignInMessage(): string {
  return (
    `Hosted chart links require sign-in. Run \`${GRAPHMYANYTHING_NPX_SYNC_CMD}\`, then call chart again. ` +
    `Do not edit MCP config; just retry after sync.`
  );
}

export function throwChartShareRequiresSignIn(): never {
  throw new Error(chartShareRequiresSignInMessage());
}