import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { listContentDays } from '../scripts/categorize-days';
import {
  findDraftMarker,
  listUntrackedDayDirs,
  verifyNoDraftMarkers,
} from '../scripts/lib/content-guards';

function gitInit(cwd: string): void {
  execFileSync('git', ['init'], { cwd, stdio: 'ignore' });
}

function gitCommitAll(cwd: string, message: string): void {
  execFileSync('git', ['add', '.'], { cwd, stdio: 'ignore' });
  execFileSync(
    'git',
    ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-m', message],
    { cwd, stdio: 'ignore' },
  );
}

test('verifyNoDraftMarkers rejects day351/source.md with [TODO: ...] and ignores code or prose', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'content-guards-markers-'));
  try {
    mkdirSync(path.join(root, 'day351'), { recursive: true });
    writeFileSync(
      path.join(root, 'day351', 'source.md'),
      ['Day 351 測試標題', '', '[TODO: 實際用起來的例子]'].join('\n'),
      'utf8',
    );
    expect(() => verifyNoDraftMarkers(root)).toThrow(/day351\/source\.md:3.*\[TODO: 實際用起來的例子\]/);

    writeFileSync(
      path.join(root, 'day351', 'source.md'),
      [
        'Day 351 測試標題',
        '',
        'No TODOs、3. 列 todo、Todo 工具、Claude hace todo esto。',
        '[Todo 工具](https://example.com) 與行內 `[TODO]`。',
        '```bash',
        '# [TODO: implement]',
        '```',
      ].join('\n'),
      'utf8',
    );
    expect(() => verifyNoDraftMarkers(root)).not.toThrow();
    expect(findDraftMarker('乾淨內文 [src: 待查]')).toEqual({
      line: 1,
      marker: '[src: 待查]',
      text: '乾淨內文 [src: 待查]',
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('listUntrackedDayDirs and listContentDays exclude untracked dayNN folders in a 100Days repo', () => {
  const repo = mkdtempSync(path.join(tmpdir(), 'content-guards-repo-'));
  try {
    const contentDir = path.join(repo, 'content');
    mkdirSync(path.join(contentDir, 'day1'), { recursive: true });
    writeFileSync(path.join(contentDir, 'day1', 'source.md'), 'Day 1 已提交\n', 'utf8');
    gitInit(repo);
    gitCommitAll(repo, 'init committed day1');

    mkdirSync(path.join(contentDir, 'day2'), { recursive: true });
    writeFileSync(path.join(contentDir, 'day2', 'source.md'), 'Day 2 未提交草稿\n', 'utf8');

    expect(listUntrackedDayDirs(contentDir)).toEqual(new Set(['day2']));
    expect(listContentDays(contentDir)).toEqual([{ day: 1, dir: 'day1' }]);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('listUntrackedDayDirs returns empty set inside a parent repo worktree (e.g. .dawsonwang-deploy/100days/content)', () => {
  const parentRepo = mkdtempSync(path.join(tmpdir(), 'content-guards-worktree-'));
  try {
    gitInit(parentRepo);
    const vendoredContent = path.join(parentRepo, '100days', 'content');
    mkdirSync(path.join(vendoredContent, 'day1'), { recursive: true });
    writeFileSync(path.join(vendoredContent, 'day1', 'source.md'), 'Day 1 已同步\n', 'utf8');

    expect(listUntrackedDayDirs(vendoredContent)).toEqual(new Set());
    expect(listContentDays(vendoredContent)).toEqual([{ day: 1, dir: 'day1' }]);
  } finally {
    rmSync(parentRepo, { recursive: true, force: true });
  }
});
