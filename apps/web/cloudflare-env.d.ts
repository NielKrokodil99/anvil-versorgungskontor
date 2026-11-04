declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TOKEN_ENCRYPTION_KEY?: string;
    BRIDGE_KEY?: string;
    SITES_SERVICE_TOKEN?: string;
    SITE_ORIGIN?: string;
    BETTER_AUTH_URL?: string;
    BETTER_AUTH_SECRET?: string;
    DISCORD_CLIENT_ID?: string;
    DISCORD_CLIENT_SECRET?: string;
    DISCORD_GUILD_ID?: string;
    DISCORD_ALLOWED_ROLE_IDS?: string;
  }
}
