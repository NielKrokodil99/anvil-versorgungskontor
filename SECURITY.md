# Security

Do not put tokens, private exports, or personal bot archives in public issues. Report vulnerabilities privately to the repository maintainer through an existing private contact channel. A dedicated security address has not yet been configured.

The current app trusts identity headers supplied by the Sites hosting boundary. Do not expose the Worker behind a proxy that accepts user-supplied `oai-authenticated-*` headers. Local mock sign-in is for loopback development only.

The current first signed-in user can claim an unowned Kontor. Bootstrap a fresh deployment privately with the intended owner before opening public access. The planned Discord authorization migration must replace this behavior with explicit configured roles.

Keep bot credentials, bridge keys, encryption keys, and OAuth secrets server-side. Review API authorization, same-origin write checks, export redaction, and optimistic concurrency when modifying persistence or authentication.
