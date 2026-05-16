// Project/App: GSD-2
// File Purpose: Regression guard for issue #6126 — buildDiscussMilestonePrompt
// must route to the headless template when called from auto-mode dispatch
// (avoids the interactive-Q&A stuck loop where CONTEXT.md never gets written).

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("buildDiscussMilestonePrompt: default (no opts) returns guided interactive template", async (t) => {
  const previousGsdHome = process.env.GSD_HOME;
  const providedGsdHome = process.env.GSD_TEST_HOME;
  const isolatedHome = providedGsdHome ?? mkdtempSync(join(tmpdir(), "gsd-discuss-default-"));
  const isolatedBase = mkdtempSync(join(tmpdir(), "gsd-discuss-default-base-"));
  process.env.GSD_HOME = isolatedHome;
  t.after(() => {
    if (previousGsdHome === undefined) delete process.env.GSD_HOME;
    else process.env.GSD_HOME = previousGsdHome;
    if (!providedGsdHome) rmSync(isolatedHome, { recursive: true, force: true });
    rmSync(isolatedBase, { recursive: true, force: true });
  });

  const { buildDiscussMilestonePrompt } = await import(`../auto-prompts.ts?test=${Date.now()}`);
  const prompt = await buildDiscussMilestonePrompt("M001", "Baseline And Safety", isolatedBase, "false");

  // Guided template preamble — unique to guided-discuss-milestone.md
  assert.match(prompt, /\*\*Working directory:\*\*/);
  assert.match(prompt, /Discuss milestone M001 \("Baseline And Safety"\)/);
  // Must NOT be the headless template
  assert.doesNotMatch(prompt, /Headless Milestone Creation/);
  assert.doesNotMatch(prompt, /do NOT ask the user questions/);
  assert.doesNotMatch(prompt, /## Provided Specification/);
});

test("buildDiscussMilestonePrompt: { headless: true } returns discuss-headless template", async (t) => {
  const previousGsdHome = process.env.GSD_HOME;
  const providedGsdHome = process.env.GSD_TEST_HOME;
  const isolatedHome = providedGsdHome ?? mkdtempSync(join(tmpdir(), "gsd-discuss-headless-"));
  const isolatedBase = mkdtempSync(join(tmpdir(), "gsd-discuss-headless-base-"));
  process.env.GSD_HOME = isolatedHome;
  t.after(() => {
    if (previousGsdHome === undefined) delete process.env.GSD_HOME;
    else process.env.GSD_HOME = previousGsdHome;
    if (!providedGsdHome) rmSync(isolatedHome, { recursive: true, force: true });
    rmSync(isolatedBase, { recursive: true, force: true });
  });

  const { buildDiscussMilestonePrompt } = await import(`../auto-prompts.ts?test=${Date.now()}`);
  const prompt = await buildDiscussMilestonePrompt(
    "M001",
    "Baseline And Safety",
    isolatedBase,
    "false",
    { headless: true },
  );

  // Headless template markers — unique to discuss-headless.md.
  assert.match(prompt, /Headless Milestone Creation/);
  assert.match(prompt, /do NOT ask the user questions/);
  assert.match(prompt, /## Provided Specification/);
  // Milestone id should be substituted
  assert.match(prompt, /M001/);
  // Must NOT be the interactive guided template — these strings live only in guided-discuss-milestone.md
  assert.doesNotMatch(prompt, /\*\*Working directory:\*\*/);
  assert.doesNotMatch(prompt, /Discuss milestone M001 \("Baseline And Safety"\)/);
});

test("buildDiscussMilestonePrompt: { headless: true } injects ROADMAP and CONTEXT-DRAFT seed when present", async (t) => {
  const previousGsdHome = process.env.GSD_HOME;
  const providedGsdHome = process.env.GSD_TEST_HOME;
  const isolatedHome = providedGsdHome ?? mkdtempSync(join(tmpdir(), "gsd-discuss-headless-seed-"));
  const isolatedBase = mkdtempSync(join(tmpdir(), "gsd-discuss-headless-seed-base-"));
  process.env.GSD_HOME = isolatedHome;
  t.after(() => {
    if (previousGsdHome === undefined) delete process.env.GSD_HOME;
    else process.env.GSD_HOME = previousGsdHome;
    if (!providedGsdHome) rmSync(isolatedHome, { recursive: true, force: true });
    rmSync(isolatedBase, { recursive: true, force: true });
  });

  const { mkdirSync, writeFileSync } = await import("node:fs");
  const milestoneDir = join(isolatedBase, ".gsd", "milestones", "M002");
  mkdirSync(milestoneDir, { recursive: true });
  writeFileSync(join(milestoneDir, "M002-ROADMAP.md"), "# Roadmap content for M002\n\n- Slice A\n- Slice B\n");
  writeFileSync(join(milestoneDir, "M002-CONTEXT-DRAFT.md"), "# Draft context for M002\n\nVision: ship the thing.\n");

  const { buildDiscussMilestonePrompt } = await import(`../auto-prompts.ts?test=${Date.now()}`);
  const prompt = await buildDiscussMilestonePrompt(
    "M002",
    "Ship The Thing",
    isolatedBase,
    "false",
    { headless: true },
  );

  assert.match(prompt, /Roadmap content for M002/);
  assert.match(prompt, /Draft context for M002/);
  assert.match(prompt, /Vision: ship the thing/);
});
