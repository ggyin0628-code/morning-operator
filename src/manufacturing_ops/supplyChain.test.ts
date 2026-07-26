import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tarballPath = 'vendor/xlsx-0.20.3.tgz';
const checksumPath = 'vendor/xlsx-0.20.3.sha256';

describe('SheetJS 官方 vendoring 供應鏈證據', () => {
  it('package.json 固定使用官方 vendored tarball', () => {
    const packageJson = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
    expect(packageJson.dependencies.xlsx).toBe('file:vendor/xlsx-0.20.3.tgz');
    expect(JSON.stringify(packageJson)).not.toContain('"xlsx":"latest"');
  });

  it('tarball 與 SHA-256 紀錄存在且內容相符', () => {
    expect(existsSync(tarballPath)).toBe(true);
    expect(existsSync(checksumPath)).toBe(true);
    const expected = readFileSync(checksumPath, 'utf8').trim().split(/\s+/)[0];
    const actual = createHash('sha256').update(readFileSync(tarballPath)).digest('hex');
    expect(actual).toBe(expected);
  });

  it('tarball 與 node_modules 實際版本均為 0.20.3', () => {
    const tarPackage = JSON.parse(execFileSync('tar', ['-xOf', tarballPath, 'package/package.json'], { encoding: 'utf8' })) as { version: string };
    const installedPackage = JSON.parse(readFileSync('node_modules/xlsx/package.json', 'utf8')) as { version: string };
    expect(tarPackage.version).toBe('0.20.3');
    expect(installedPackage.version).toBe('0.20.3');
  });

  it('lockfile 不再解析 xlsx 0.18.5 或 latest', () => {
    const lockfile = readFileSync('pnpm-lock.yaml', 'utf8');
    expect(lockfile).toContain('file:vendor/xlsx-0.20.3.tgz');
    expect(lockfile).not.toContain('xlsx@0.18.5');
    expect(lockfile).not.toMatch(/xlsx:\s*\n\s+specifier: latest/);
  });
});
