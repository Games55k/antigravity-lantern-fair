import type { Config } from './config.ts';

export interface Telemetry {
  conversationId: string;
  contextPct: number;
  cacheHitPct: number | null;
  maxTokens: number;
  latestRequestId: string;
}

export interface LiveStatus {
  running: boolean;
  attachedWindows: number;
  cdpPort: number | null;
  pid?: number;
  webUiPort?: number | null;
}

export interface PanelState {
  ok: true;
  config: Config;
  defaults: Readonly<Config>;
  status: LiveStatus;
  configPath: string;
}

export type SavedConfig = Pick<PanelState, 'ok' | 'config' | 'status'>;
export type FireworkResult = { ok: boolean; windows: number };
export type AnimationState = 'idle' | 'sending' | 'thinking' | 'complete';

export interface ComposerOptions {
  config?: Partial<Config>;
  cssText?: string;
  initialContextPct?: number;
}

export type RuntimeReply =
  | { ok: true; owner?: string; removed?: boolean; unmounted?: never; changed?: never }
  | { ok: false; unmounted?: true; changed?: true; error?: string };

export interface ComposerController {
  ok: boolean;
  __cny27Hash?: string;
  __cny27AssetHash?: string;
  syncConfig(next?: Partial<Config>): RuntimeReply;
  getActiveConversationId(): string;
  heartbeat(ownerToken?: string, ttlMs?: number): RuntimeReply;
  setDemoContext(value: number, compressed?: boolean): void;
  launchFirework(): void;
  updateTelemetry(data?: Partial<Telemetry>): RuntimeReply;
  destroy(): void;
}

export type ComposerFactory = (options?: ComposerOptions) => ComposerController;

export interface RuntimeGlobals {
  __agCny27Voxel?: ComposerController;
  __agCny27VoxelFactory?: ComposerFactory;
  __agCny27Epoch?: number;
  __agCny27PendingMount?: { cancel(): void };
}

export interface MountRequest {
  initialContextPct: number;
  config: Partial<Config>;
  codeHash: string;
  assetHash: string;
}

export type PageCommand =
  | { action: 'syncConfig'; config: Partial<Config>; codeHash: string }
  | { action: 'updateTelemetry'; telemetry: Telemetry }
  | { action: 'heartbeat'; ownerToken: string; leaseMs: number }
  | { action: 'launchFirework' };
