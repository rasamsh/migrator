# Playwright BDD Migration Agent

A comprehensive toolkit for migrating browser-based JavaScript tests to Playwright BDD format, optimized for use with VS Code and GitHub Copilot.

## Features

- **Automatic Analysis**: Detect testing framework and identify migration complexity
- **Smart Conversion**: Transform selectors, waits, and assertions to Playwright
- **BDD Generation**: Create feature files and step definitions automatically
- **Test Fixing**: Identify and fix common migration issues
- **VS Code Integration**: Custom Copilot instructions for AI-assisted migration

## Quick Start

### 1. Clone and Install

```bash
# Clone this repository or copy files to your project
cp -r playwright-migration-agent/.github your-project/
cp -r playwright-migration-agent/.vscode your-project/
cp playwright-migration-agent/package.json your-project/
cp playwright-migration-agent/playwright.config.ts your-project/
cp playwright-migration-agent/tsconfig.json your-project/
cp -r playwright-migration-agent/scripts your-project/

# Install dependencies
cd your-project
npm install
npx playwright install
```

### 2. Analyze Your Tests

```bash
npm run analyze
```

This generates a `migration-report.json` with:
- Framework detection
- Complexity assessment
- Problematic patterns
- Migration recommendations

### 3. Run Migration

```bash
# Migrate all test files
npm run migrate:all

# Or migrate a single file
npm run migrate:single path/to/test.js
```

### 4. Generate Step Definitions

```bash
npm run generate:steps
```

### 5. Fix Issues

```bash
npm run migrate:fix
```

### 6. Run Tests

```bash
npm test
```

## Project Structure

```
your-project/
├── .github/
│   └── copilot-instructions.md    # Copilot custom instructions
├── .vscode/
│   ├── settings.json              # VS Code settings
│   └── tasks.json                 # VS Code tasks
├── scripts/
│   ├── analyze-tests.js           # Test analyzer
│   ├── migrate-all.js             # Migration script
│   ├── fix-broken-tests.js        # Test fixer
│   └── generate-steps.js          # Step generator
├── tests/
│   ├── features/                  # Gherkin feature files
│   │   └── *.feature
│   ├── steps/                     # Step definitions
│   │   └── *.steps.ts
│   └── support/                   # Support files
│       ├── world.ts               # Custom world
│       └── hooks.ts               # Cucumber hooks
├── docs/
│   └── PROMPTS.md                 # Copilot prompts collection
├── playwright.config.ts           # Playwright configuration
├── package.json
└── tsconfig.json
```

## VS Code Copilot Integration

### Using Custom Instructions

The `.github/copilot-instructions.md` file automatically configures Copilot with:
- Playwright selector mappings
- BDD best practices
- Edge case handling
- Migration patterns

### Copilot Prompts

Open `docs/PROMPTS.md` for a comprehensive collection of prompts for:
- Analyzing test suites
- Migrating individual files
- Fixing common issues
- Generating BDD artifacts

### Example Workflow

1. **Open a test file** in VS Code
2. **Press** `Ctrl+Shift+I` to open Copilot Chat
3. **Use a prompt** like:
   ```
   @workspace Migrate this Cypress test to Playwright BDD format.
   Create a feature file and step definitions.
   ```
4. **Review and apply** the suggested changes
5. **Run tests** to verify: `npm test`

## Migration Patterns

### Selector Conversion

| Original | Playwright |
|----------|-----------|
| `document.getElementById('x')` | `page.locator('#x')` |
| `cy.get('.class')` | `page.locator('.class')` |
| `driver.findElement(By.xpath('//div'))` | `page.locator('xpath=//div')` |
| `$('.jquery')` | `page.locator('.jquery')` |

### Wait Conversion

| Original | Playwright |
|----------|-----------|
| `setTimeout(fn, 1000)` | `await page.waitForTimeout(1000)` |
| `cy.wait(1000)` | Auto-waiting (remove) |
| `driver.wait(EC.visible)` | `await expect(locator).toBeVisible()` |

### Assertion Conversion

| Original | Playwright |
|----------|-----------|
| `.should('be.visible')` | `await expect(locator).toBeVisible()` |
| `.should('have.text', 'x')` | `await expect(locator).toHaveText('x')` |
| `expect(el).toBeTruthy()` | `await expect(locator).toBeAttached()` |

## Configuration

### Playwright Config

Edit `playwright.config.ts` to customize:
- Browser projects
- Base URL
- Timeouts
- Reporters
- Parallel execution

### BDD Config

The config uses `playwright-bdd` with:
- Feature files in `tests/features/`
- Step definitions in `tests/steps/`
- Cucumber HTML/JSON reports

## VS Code Tasks

Run migration tasks from the Command Palette (`Ctrl+Shift+P` → "Tasks: Run Task"):

- **Migration: Analyze Test Files** - Generate analysis report
- **Migration: Convert All Tests** - Run full migration
- **Migration: Fix Broken Tests** - Auto-fix common issues
- **Migration: Generate Step Definitions** - Create steps from features
- **Migration: Run Migrated Tests** - Execute Playwright tests

## Troubleshooting

### Missing Awaits

The fixer script automatically adds missing `await` statements. Run:
```bash
npm run migrate:fix
```

### Selector Issues

If selectors aren't working:
1. Check for jQuery-style pseudo-selectors (`:first`, `:visible`)
2. Verify CSS selector syntax
3. Consider using role-based selectors for accessibility

### Timing Issues

Replace hardcoded waits with:
```typescript
// Instead of: await page.waitForTimeout(1000)
await expect(page.locator('.element')).toBeVisible();
```

### Step Definition Errors

Ensure:
1. Step text matches exactly between feature and steps
2. Functions are `async`
3. `this.page` has null check (`this.page!`)

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `npm test`
5. Submit a pull request

## License

MIT License - feel free to use and modify for your projects.
