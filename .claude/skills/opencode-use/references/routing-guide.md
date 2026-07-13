# Routing guide

Transient model errors use same-tier failover. Shared provider quota errors disable that provider and move to another provider. Normal model responses that fail acceptance are capability failures, not failover; allow tier upgrade only when the user enabled it.
