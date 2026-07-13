# Security

The server uses stdio, validates Windows absolute paths, rejects project roots and common secret files, caps attachments at five/20 MiB each, redacts token-like output, and caps response text. It does not expose shell execution, auth mutation, config mutation, unrestricted permissions, or session sharing.
