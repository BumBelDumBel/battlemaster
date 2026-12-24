import { z } from 'zod';

// Zod would generate code to be faster, which the Content Security Policy forbids. This has to happen
// before any schema is created, so this file is imported before everything else.
z.config({ jitless: true });
