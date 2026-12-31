/**
 * MCP Tool: diff_perchance
 * Compare two .perchance generators structurally by list, item and odds.
 */
import { diffPerchance } from '../../core/perchance-parser.js';

export const diffTool = {
  schema: {
    name: 'diff_perchance',
    description: 'Compare two .perchance generators and report added/removed lists, items and odds changes.',
    inputSchema: {
      type: 'object',
      properties: {
        before: { type: 'string', description: 'Original .perchance source' },
        after: { type: 'string', description: 'Updated .perchance source' },
      },
      required: ['before', 'after'],
    },
  },
  handler: async (args: Record<string, unknown>) => {
    const result = diffPerchance(
      typeof args.before === 'string' ? args.before : '',
      typeof args.after === 'string' ? args.after : ''
    );
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  },
};
