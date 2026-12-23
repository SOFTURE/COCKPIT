# Research: remove-node-20-actions

- **Where the warning is:** the annotations of the last run of every workflow. `ci` 51338095871: four jobs (`gates`, `e2e`,
  `deploy-dry-run`, `cli-package`), each naming `actions/checkout` v4.4.0 and `actions/setup-node` v4.4.0. `publish-cli`
  46842099058: the same two. `release`, `deploy` and `roadmap-sync`: none.
- **A silent one:** `actions/upload-artifact` v4.6.2 in `e2e` also targets Node.js 20; it runs only on a failure, so a green
  run never shows it.
- **SOFTURE/AI workflows:** the pinned commit's `deploy-app`, `deploy-cut-release`, `deploy-report` and `actions/deploy` use
  checkout v7.0.1, setup-node v7.2.0 and upload-artifact v7.0.2 already. Nothing to file.
- **Targets**, each tag fetched from upstream, its commit and `runs.using` read (`node24` in all three):
  - `actions/checkout` v7.0.1: 3d3c42e5aac5ba805825da76410c181273ba90b1
  - `actions/setup-node` v7.2.0: 8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce
  - `actions/upload-artifact` v7.0.2: cf430e030ddbb5b0abf93d22962f4752f3646cd9
- **Breaking changes that could reach us:** setup-node v7 no longer exports a dummy `NODE_AUTH_TOKEN` when `registry-url`
  is set (`publish-cli` sets it). Its README says trusted publishing is not affected. Checked locally with the `.npmrc` v7
  writes and no token: npm 10 and npm 11.21.3 read the registry, and `npm publish --dry-run` reaches the registry's version
  check. Automatic caching (v5/v6) changes nothing: every job sets `cache: npm`.
