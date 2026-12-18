import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

export interface DraftMarkerHit {
  /** 1-based line number. */
  line: number;
  marker: string;
  text: string;
}

const DAY_DIR_RE = /^day\d+$/;
const FENCE_RE = /^\s*```/;
const INLINE_CODE_RE = /`[^`\n]+`/g;
const DRAFT_MARKER_SOURCE =
  '\\[(?:(?:TODO|FIXME|TBD|WIP|XXX)(?=$|\\s|[:：\\]]))[^\\]]*\\](?!\\()' +
  '|\\[src\\s*[:：][^\\]]*\\](?!\\()' +
  '|\\[(?:待補|待查|待確認)(?:[:：\\s][^\\]]*)?\\](?!\\()';

/** Find all unresolved bracketed draft markers outside code fences and inline code spans. */
export function findAllDraftMarkers(text: string): DraftMarkerHit[] {
  const hits: DraftMarkerHit[] = [];
  const lines = text.split('\n');
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i] ?? '';
    if (FENCE_RE.test(rawLine)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const scrubbed = rawLine.replace(INLINE_CODE_RE, '');
    const matcher = new RegExp(DRAFT_MARKER_SOURCE, 'gi');
    let match = matcher.exec(scrubbed);
    while (match !== null) {
      hits.push({ line: i + 1, marker: match[0], text: rawLine.trim() });
      match = matcher.exec(scrubbed);
    }
  }
  return hits;
}

/** The first unresolved bracketed draft marker outside code, or null when clean. */
export function findDraftMarker(text: string): DraftMarkerHit | null {
  return findAllDraftMarkers(text)[0] ?? null;
}

/**
 * Identify dayNN folders in a 100Days git checkout whose source.md is not tracked in git.
 * Returns an empty set if `contentDir` is not the top-level `content/` folder of a git repo
 * (for example, inside a deploy worktree's vendored `100days/content` directory).
 */
export function listUntrackedDayDirs(contentDir: string): Set<string> {
  const absContent = path.resolve(contentDir);
  if (!existsSync(absContent)) return new Set();

  const top = spawnSync('git', ['-C', absContent, 'rev-parse', '--show-toplevel'], {
    encoding: 'utf8',
  });
  if (top.status !== 0) return new Set();

  const topLevelReal = realpathSync(top.stdout.trim());
  const contentParentReal = realpathSync(path.dirname(absContent));
  if (topLevelReal !== contentParentReal) return new Set();

  const ls = spawnSync('git', ['-C', absContent, 'ls-files', '--', 'day*/source.md'], {
    encoding: 'utf8',
  });
  if (ls.status !== 0) return new Set();

  const tracked = new Set(
    ls.stdout
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => line.split('/', 1)[0] ?? ''),
  );

  const untracked = new Set<string>();
  for (const name of readdirSync(absContent)) {
    if (!DAY_DIR_RE.test(name)) continue;
    if (!existsSync(path.join(absContent, name, 'source.md'))) continue;
    if (!tracked.has(name)) untracked.add(name);
  }
  return untracked;
}

/**
 * Fail closed if any tracked `dayNN/source.md` in `contentDir` contains an unresolved draft marker.
 */
export function verifyNoDraftMarkers(contentDir: string, onlyDays?: string[]): void {
  const absContent = path.resolve(contentDir);
  if (!existsSync(absContent)) return;
  const untracked = listUntrackedDayDirs(absContent);
  const scope = onlyDays ? new Set(onlyDays) : null;
  const problems: string[] = [];

  for (const dir of readdirSync(absContent).sort()) {
    if (!DAY_DIR_RE.test(dir)) continue;
    if (scope && !scope.has(dir)) continue;
    if (untracked.has(dir)) continue;
    const sourcePath = path.join(absContent, dir, 'source.md');
    if (!existsSync(sourcePath)) continue;
    const raw = readFileSync(sourcePath, 'utf8');
    for (const hit of findAllDraftMarkers(raw)) {
      problems.push(`${dir}/source.md:${hit.line} ${hit.marker}`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`Refusing to deploy unresolved draft marker(s): ${problems.join('; ')}`);
  }
}
