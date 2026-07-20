import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('開源交付授權檔', () => {
  it('保留 LICENSE、NOTICE、ATTRIBUTION 與 README 聲明', () => {
    const license = readFileSync('LICENSE', 'utf8');
    const notice = readFileSync('NOTICE', 'utf8');
    const attribution = readFileSync('ATTRIBUTION.md', 'utf8');
    const readme = readFileSync('README.md', 'utf8');
    expect(license).toContain('Apache License');
    expect(license).toContain('Version 2.0, January 2004');
    expect(notice).toContain('Morning Operator / 早安店長');
    expect(attribution).toContain('https://github.com/mars-tw/morning-operator');
    expect(attribution).toContain('不是原作者的官方產品');
    expect(readme).toContain('來源、授權與修改聲明');
  });
});
