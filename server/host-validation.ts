function collectDeploymentDomains(): Set<string> {
  const allowedHosts = new Set<string>();

  const deploymentDomains = process.env.DEPLOYMENT_DOMAINS ?? process.env.REPLIT_DOMAINS;
  if (deploymentDomains) {
    deploymentDomains.split(",").forEach((domain: string) => {
      const trimmed = domain.trim().toLowerCase();
      if (trimmed) allowedHosts.add(trimmed);
    });
  }

  const primaryDomain =
    process.env.DEPLOYMENT_DOMAIN ??
    process.env.DEPLOY_DOMAIN ??
    process.env.REPLIT_DEV_DOMAIN;
  if (primaryDomain) {
    allowedHosts.add(primaryDomain.trim().toLowerCase());
  }

  return allowedHosts;
}

export function isHostAllowed(host: string): boolean {
  const allowedHosts = collectDeploymentDomains();
  const hostName = host.split(":")[0].toLowerCase();

  if (allowedHosts.has(hostName)) {
    return true;
  }

  if (process.env.NODE_ENV !== "production") {
    if (hostName === "localhost" || hostName === "127.0.0.1") {
      return true;
    }
  }

  return false;
}
