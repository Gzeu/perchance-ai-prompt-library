/**
 * MCP Tool: validate_syntax
 * Validates .perchance generator syntax using the full Perchance linter.
 */

import { lintPerchance } from '../../core/perchance-parser.js';

export const validateTool = {
  schema: {
    name: 'validate_syntax',
    description: 'Lint .perchance syntax with stable diagnostic codes, line/column positions and fix hints.',
    inputSchema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'The .perchance generator code to validate',
        },
        strict: {
          type: 'boolean',
          description: 'Treat warnings as failures (default: false)',
        },
      },
      required: ['code'],
    },
  },

  handler: async (args: Record<string, unknown>) => {
    const code = typeof args.code === 'string' ? args.code : '';
    const result = lintPerchance(code, { strict: Boolean(args.strict) });
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          valid: result.valid,
          errorCount: result.errors.length,
          warningCount: result.warnings.length,
          errors: result.errors,
          warnings: result.warnings,
          stats: result.stats,
          suggestion: !result.stats.hasOutput
            ? 'Add an "output" list as the first list so results display on perchance.org'
            : undefined,
        }, null, 2),
      }],
    };
  },
};
