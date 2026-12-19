import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unpinnedPackage } from '../src/sources/mcp.ts';

test('runner packages without a fixed version are unpinned', () => {
  const cases: [string, string[], string | undefined][] = [
    ['npx', ['-y', '@upstash/context7-mcp'], '@upstash/context7-mcp'],
    ['npx', ['-y', 'firebase-tools@latest', 'mcp'], 'firebase-tools@latest'],
    ['npx.cmd', ['pkg@^1.2.0'], 'pkg@^1.2.0'],
    ['npx', ['@scope/pkg@1.2.3'], undefined],
    ['uvx', ['--python', '3.12', 'browser-use@latest', '--cli-mcp'], 'browser-use@latest'],
    ['uvx', ['awslabs.aws-pricing-mcp-server@latest'], 'awslabs.aws-pricing-mcp-server@latest'],
    ['uvx', ['mcp-server-fetch==2025.1.0'], undefined],
    ['uvx', ['--from', 'git+https://github.com/aws/mcp-proxy-for-aws@3f655f0f5421b35f', 'mcp-proxy-for-aws'], undefined],
    ['node', ['server.js'], undefined],
  ];
  for (const [cmd, args, expected] of cases) assert.equal(unpinnedPackage(cmd, args), expected, `${cmd} ${args.join(' ')}`);
});
