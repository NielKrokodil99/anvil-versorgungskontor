declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TOKEN_ENCRYPTION_KEY?: string;
    BRIDGE_KEY?: string;
    SITES_SERVICE_TOKEN?: string;
    SITE_ORIGIN?: string;
  }
}
