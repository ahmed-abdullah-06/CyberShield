# CyberShield OpenCode Preparation Pack

## Put these files in the root of your `CyberShield` project folder

- `CYBERSHIELD_PROJECT_SPEC.md` — existing project specification.
- `DESIGN_SYSTEM.md` — existing design system.
- `OPENCODE_MASTER_PROMPT.md` — updated OpenCode instructions.
- `AGENTS.md` — persistent agent rules.
- `SKILLS.md` — engineering standards.
- `PLAN.md` — roadmap and phase exit criteria.
- `PHASE_PROMPTS.docx` — Word guide with copy/paste prompts for every phase.

## How to use

1. Open the CyberShield folder in OpenCode.
2. Paste the Phase 0 prompt from `PHASE_PROMPTS.docx`.
3. Review the repository inspection report.
4. Approve Phase 1 only when you understand and agree with the plan.
5. After each phase, review the implementation and test results.
6. Paste the next phase prompt only after the previous phase's exit criteria are met.

Do not paste all phase prompts at once. They are intentionally separate to prevent uncontrolled code generation.

## Important
OpenCode may automatically discover `AGENTS.md` when it is in the repository. Keep the other Markdown files in the root as well. `SKILLS.md` is a project guidance document; it is not necessarily an automatically loaded native skill definition in every OpenCode configuration. The master prompt explicitly instructs the agent to read it.

The phase prompts refer to the existing project specification and design system. Keep those original files in the same folder.
