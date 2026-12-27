import { describe, expect, test } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CAREER_TIMELINE,
  ENTERPRISE_CASES,
  POLAROID_PHOTOS,
  TECH_PROFILE_META,
  TECH_SHOWCASES,
  TECH_STACK_BOXES,
  TRAINING_CARDS,
} from '../src/data/tech-profile';

const root = process.cwd();
const source = (relativePath: string) => readFileSync(path.join(root, relativePath), 'utf8');

describe('/tech-profile route and assets', () => {
  test('route exists, uses BaseLayout, and has no external pages.dev asset URLs', () => {
    const page = source('src/pages/tech-profile.astro');
    const data = source('src/data/tech-profile.ts');

    expect(page).toContain("import BaseLayout from '../layouts/BaseLayout.astro';");
    expect(page).toContain('class="tp-warm"');
    expect(page).not.toContain('dawson-tech-profile.pages.dev');
    expect(data).not.toContain('dawson-tech-profile.pages.dev');
  });

  test('every referenced local image exists under public/', () => {
    const imagePaths = [
      TECH_PROFILE_META.portraitSrc,
      ...TECH_SHOWCASES.flatMap(s => s.shots.map(shot => shot.src)),
      ...POLAROID_PHOTOS.map(p => p.src),
    ];

    for (const imgPath of imagePaths) {
      expect(imgPath.startsWith('/')).toBe(true);
      expect(existsSync(path.join(root, 'public', imgPath.slice(1)))).toBe(true);
    }
  });

  test('defines expected sections, accessible controls, print rules, and Nav/Footer links', () => {
    expect(TECH_SHOWCASES).toHaveLength(3);
    expect(ENTERPRISE_CASES).toHaveLength(4);
    expect(POLAROID_PHOTOS).toHaveLength(4);
    expect(TRAINING_CARDS).toHaveLength(4);
    expect(CAREER_TIMELINE).toHaveLength(7);
    expect(TECH_STACK_BOXES).toHaveLength(4);

    const page = source('src/pages/tech-profile.astro');
    expect(page).toContain('<dialog class="lightbox"');
    expect(page).toContain('aria-pressed=');
    expect(page).not.toContain('role="tablist"');
    expect(page).not.toContain('role="button"');
    expect(page).toContain(':global(html.js .home-warm [data-reveal].reveal)');

    expect(source('src/components/Nav.astro')).toContain("href: '/tech-profile'");
    expect(source('src/components/Footer.astro')).toContain('href="/tech-profile"');
    expect(source('src/styles/home-warm.css')).toContain('white-space: nowrap;');
  });
});
