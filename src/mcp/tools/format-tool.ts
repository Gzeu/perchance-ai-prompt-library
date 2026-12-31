/**
 * MCP Tool: format_perchance
 * Deterministically normalize indentation and whitespace in .perchance code.
 */
import { formatPerchance } from '../../core/perchance-parser.js';

export const formatTool = {
  schema: {
    name: 'format_perchance',
    description: 'Normalize indentation, line endings and trailing whitespace of .perchance code.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'The .perchance source to format' },
        indent: { type: 'number', description: 'Spaces per indent level (default: 2)' },
      },
      required: ['code'],
    },
  },
  handler: async (args: Record<string, unknown>) => {
    const code = typeof args.code === 'string' ? args.code : '';
    const result = formatPerchance(code, {
      indent: typeof args.indent === 'number' ? args.indent : 2,
    });
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({ code: result.code, changed: result.changed, fixes: result.fixes }, null, 2),
      }],
    };
  },
};
