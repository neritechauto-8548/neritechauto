# Source and local hardening

- Upstream skill: https://github.com/shadcn-ui/ui/tree/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/skills/shadcn
- Upstream commit: c666d3cf934de461faf5ebfb24717cf06ab3bbd5
- License: MIT; exact upstream LICENSE.md is included.
- Local hardening: removed the allowed-tools entry for `npx shadcn@latest` and replaced automatic shell interpolation with a snapshot taken from PortalCliente/components.json and package.json. This prevents a network-fetched CLI from running when the skill is loaded. Other source guidance remains unchanged.
