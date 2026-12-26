import type { ComposerFactory, RuntimeGlobals } from '../shared/types.ts';

declare global {
  interface Window extends RuntimeGlobals {
    // Loading the browser bundle registers the factory before the preview mounts.
    __agCny27VoxelFactory: ComposerFactory;
  }
}
