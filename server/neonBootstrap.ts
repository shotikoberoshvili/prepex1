import { restoreFromNeonBeforeDbOpen } from './neonPersistence.ts';

// Top-level await ensures Neon snapshot & uploaded files restore before server/db.ts opens prepex.db
await restoreFromNeonBeforeDbOpen();
