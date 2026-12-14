#!/usr/bin/env node
// Antigravity Sidecar entry point for 上元灯市 (Antigravity Lantern Fair).
import { runWatchDaemon } from '../../src/inject.mjs';

await runWatchDaemon({ managedBySidecar: true });
