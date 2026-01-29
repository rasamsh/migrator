#!/usr/bin/env node

/**
 * Migration Script
 * Converts browser JS / other framework tests to Playwright BDD
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import chalk from 'chalk';
import ora from 'ora';

// Transformation rules for different patterns
const TRANSFORMATIONS = {
  // Selector transformations
  selectors: [
    // document.getElementById -> page.locator
    {
      pattern: /document\.getElementById\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('#$1')",
    },
    // document.querySelector -> page.locator
    {
      pattern: /document\.querySelector\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
    // document.querySelectorAll -> page.locator (handles multiple)
    {
      pattern: /document\.querySelectorAll\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
    // getElementsByClassName -> page.locator
    {
      pattern: /document\.getElementsByClassName\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('.$1')",
    },
    // jQuery selectors
    {
      pattern: /\$\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
    // Cypress cy.get
    {
      pattern: /cy\.get\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
    // Cypress cy.contains
    {
      pattern: /cy\.contains\(['"]([^'"]+)['"]\)/g,
      replacement: "page.getByText('$1')",
    },
    // Selenium By.id
    {
      pattern: /driver\.findElement\(By\.id\(['"]([^'"]+)['"]\)\)/g,
      replacement: "page.locator('#$1')",
    },
    // Selenium By.css
    {
      pattern: /driver\.findElement\(By\.css\(['"]([^'"]+)['"]\)\)/g,
      replacement: "page.locator('$1')",
    },
    // Selenium By.xpath
    {
      pattern: /driver\.findElement\(By\.xpath\(['"]([^'"]+)['"]\)\)/g,
      replacement: "page.locator('xpath=$1')",
    },
    // Puppeteer page.$
    {
      pattern: /page\.\$\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
    // Puppeteer page.$$
    {
      pattern: /page\.\$\$\(['"]([^'"]+)['"]\)/g,
      replacement: "page.locator('$1')",
    },
  ],

  // Action transformations
  actions: [
    // .click() -> await .click()
    {
      pattern: /(\w+)\.click\(\)/g,
      replacement: 'await $1.click()',
    },
    // Cypress .click()
    {
      pattern: /\.click\(\)/g,
      replacement: '.click()',
      context: 'cypress',
    },
    // .type() / .sendKeys() -> .fill()
    {
      pattern: /\.type\(['"]([^'"]+)['"]\)/g,
      replacement: ".fill('$1')",
    },
    {
      pattern: /\.sendKeys\(['"]([^'"]+)['"]\)/g,
      replacement: ".fill('$1')",
    },
    // Cypress type
    {
      pattern: /cy\.type\(['"]([^'"]+)['"]\)/g,
      replacement: ".fill('$1')",
    },
    // .clear()
    {
      pattern: /\.clear\(\)/g,
      replacement: ".clear()",
    },
    // .submit()
    {
      pattern: /\.submit\(\)/g,
      replacement: ".press('Enter')",
    },
    // .focus()
    {
      pattern: /\.focus\(\)/g,
      replacement: ".focus()",
    },
    // .blur()
    {
      pattern: /\.blur\(\)/g,
      replacement: ".blur()",
    },
    // .hover() / .mouseOver()
    {
      pattern: /\.hover\(\)/g,
      replacement: ".hover()",
    },
    {
      pattern: /\.mouseOver\(\)/g,
      replacement: ".hover()",
    },
    // .check() / .uncheck()
    {
      pattern: /\.check\(\)/g,
      replacement: ".check()",
    },
    {
      pattern: /\.uncheck\(\)/g,
      replacement: ".uncheck()",
    },
    // .select() / .selectByValue()
    {
      pattern: /\.select\(['"]([^'"]+)['"]\)/g,
      replacement: ".selectOption('$1')",
    },
    {
      pattern: /\.selectByValue\(['"]([^'"]+)['"]\)/g,
      replacement: ".selectOption('$1')",
    },
    // Double click
    {
      pattern: /\.doubleClick\(\)/g,
      replacement: ".dblclick()",
    },
    {
      pattern: /\.dblClick\(\)/g,
      replacement: ".dblclick()",
    },
    // Right click
    {
      pattern: /\.rightClick\(\)/g,
      replacement: ".click({ button: 'right' })",
    },
    {
      pattern: /\.contextmenu\(\)/g,
      replacement: ".click({ button: 'right' })",
    },
  ],

  // Navigation transformations
  navigation: [
    // window.location = url
    {
      pattern: /window\.location\s*=\s*['"]([^'"]+)['"]/g,
      replacement: "await page.goto('$1')",
    },
    // window.location.href = url
    {
      pattern: /window\.location\.href\s*=\s*['"]([^'"]+)['"]/g,
      replacement: "await page.goto('$1')",
    },
    // Cypress cy.visit
    {
      pattern: /cy\.visit\(['"]([^'"]+)['"]\)/g,
      replacement: "await page.goto('$1')",
    },
    // Selenium driver.get
    {
      pattern: /driver\.get\(['"]([^'"]+)['"]\)/g,
      replacement: "await page.goto('$1')",
    },
    // Puppeteer page.goto
    {
      pattern: /page\.goto\(['"]([^'"]+)['"]\)/g,
      replacement: "await page.goto('$1')",
    },
    // browser.navigate().to()
    {
      pattern: /browser\.navigate\(\)\.to\(['"]([^'"]+)['"]\)/g,
      replacement: "await page.goto('$1')",
    },
    // .reload()
    {
      pattern: /\.reload\(\)/g,
      replacement: "await page.reload()",
    },
    // .goBack()
    {
      pattern: /\.goBack\(\)/g,
      replacement: "await page.goBack()",
    },
    // .goForward()
    {
      pattern: /\.goForward\(\)/g,
      replacement: "await page.goForward()",
    },
  ],

  // Wait transformations
  waits: [
    // setTimeout -> waitForTimeout (with warning comment)
    {
      pattern: /setTimeout\(\s*(?:function\s*\(\)\s*\{[^}]*\}|[^,]+)\s*,\s*(\d+)\s*\)/g,
      replacement: '/* TODO: Replace with proper waiting */ await page.waitForTimeout($1)',
    },
    // sleep -> waitForTimeout (with warning)
    {
      pattern: /(?:await\s+)?sleep\((\d+)\)/g,
      replacement: '/* TODO: Replace with proper waiting */ await page.waitForTimeout($1)',
    },
    // cy.wait(ms)
    {
      pattern: /cy\.wait\((\d+)\)/g,
      replacement: '/* TODO: Replace with proper waiting */ await page.waitForTimeout($1)',
    },
    // driver.sleep
    {
      pattern: /driver\.sleep\((\d+)\)/g,
      replacement: '/* TODO: Replace with proper waiting */ await page.waitForTimeout($1)',
    },
    // waitForSelector
    {
      pattern: /(?:await\s+)?page\.waitForSelector\(['"]([^'"]+)['"]\)/g,
      replacement: "await page.locator('$1').waitFor()",
    },
    // waitForNavigation
    {
      pattern: /(?:await\s+)?page\.waitForNavigation\(\)/g,
      replacement: "await page.waitForLoadState('networkidle')",
    },
    // Selenium explicit wait for element
    {
      pattern: /driver\.wait\(until\.elementLocated\(By\.css\(['"]([^'"]+)['"]\)\)/g,
      replacement: "await page.locator('$1').waitFor()",
    },
    // Selenium EC.presenceOfElementLocated
    {
      pattern: /ExpectedConditions\.presenceOfElementLocated\(By\.css\(['"]([^'"]+)['"]\)\)/g,
      replacement: "page.locator('$1').waitFor()",
    },
    {
      pattern: /EC\.presenceOfElementLocated\(By\.css\(['"]([^'"]+)['"]\)\)/g,
      replacement: "page.locator('$1').waitFor()",
    },
  ],

  // Assertion transformations
  assertions: [
    // Cypress .should('be.visible')
    {
      pattern: /\.should\(['"]be\.visible['"]\)/g,
      replacement: "; await expect($PREV).toBeVisible()",
      needsContext: true,
    },
    // Cypress .should('have.text', 'x')
    {
      pattern: /\.should\(['"]have\.text['"],\s*['"]([^'"]+)['"]\)/g,
      replacement: "; await expect($PREV).toHaveText('$1')",
      needsContext: true,
    },
    // Cypress .should('contain', 'x')
    {
      pattern: /\.should\(['"]contain['"],\s*['"]([^'"]+)['"]\)/g,
      replacement: "; await expect($PREV).toContainText('$1')",
      needsContext: true,
    },
    // Cypress .should('exist')
    {
      pattern: /\.should\(['"]exist['"]\)/g,
      replacement: "; await expect($PREV).toBeAttached()",
      needsContext: true,
    },
    // Cypress .should('not.exist')
    {
      pattern: /\.should\(['"]not\.exist['"]\)/g,
      replacement: "; await expect($PREV).not.toBeAttached()",
      needsContext: true,
    },
    // Cypress .should('have.value', 'x')
    {
      pattern: /\.should\(['"]have\.value['"],\s*['"]([^'"]+)['"]\)/g,
      replacement: "; await expect($PREV).toHaveValue('$1')",
      needsContext: true,
    },
    // Cypress .should('be.checked')
    {
      pattern: /\.should\(['"]be\.checked['"]\)/g,
      replacement: "; await expect($PREV).toBeChecked()",
      needsContext: true,
    },
    // Cypress .should('be.disabled')
    {
      pattern: /\.should\(['"]be\.disabled['"]\)/g,
      replacement: "; await expect($PREV).toBeDisabled()",
      needsContext: true,
    },
    // Cypress .should('have.attr', 'x', 'y')
    {
      pattern: /\.should\(['"]have\.attr['"],\s*['"]([^'"]+)['"],\s*['"]([^'"]+)['"]\)/g,
      replacement: "; await expect($PREV).toHaveAttribute('$1', '$2')",
      needsContext: true,
    },
    // Jest/Jasmine expect().toBe()
    {
      pattern: /expect\(([^)]+)\)\.toBe\(([^)]+)\)/g,
      replacement: "expect($1).toBe($2)",
    },
    // Jest/Jasmine expect().toEqual()
    {
      pattern: /expect\(([^)]+)\)\.toEqual\(([^)]+)\)/g,
      replacement: "expect($1).toEqual($2)",
    },
    // Chai expect().to.equal()
    {
      pattern: /expect\(([^)]+)\)\.to\.equal\(([^)]+)\)/g,
      replacement: "expect($1).toBe($2)",
    },
    // Chai expect().to.be.true
    {
      pattern: /expect\(([^)]+)\)\.to\.be\.true/g,
      replacement: "expect($1).toBe(true)",
    },
    // Chai expect().to.be.false
    {
      pattern: /expect\(([^)]+)\)\.to\.be\.false/g,
      replacement: "expect($1).toBe(false)",
    },
    // Chai expect().to.include()
    {
      pattern: /expect\(([^)]+)\)\.to\.include\(([^)]+)\)/g,
      replacement: "expect($1).toContain($2)",
    },
  ],

  // Property access transformations
  properties: [
    // .innerText -> .textContent()
    {
      pattern: /(\w+)\.innerText/g,
      replacement: 'await $1.textContent()',
    },
    // .innerHTML -> .innerHTML()
    {
      pattern: /(\w+)\.innerHTML/g,
      replacement: 'await $1.innerHTML()',
    },
    // .value (on input) -> .inputValue()
    {
      pattern: /(\w+)\.value(?!\s*=)/g,
      replacement: 'await $1.inputValue()',
    },
    // .getAttribute('x') -> .getAttribute('x')
    {
      pattern: /(\w+)\.getAttribute\(['"]([^'"]+)['"]\)/g,
      replacement: "await $1.getAttribute('$2')",
    },
    // jQuery .val() -> .inputValue()
    {
      pattern: /\.val\(\)/g,
      replacement: '.inputValue()',
    },
    // jQuery .text() -> .textContent()
    {
      pattern: /\.text\(\)/g,
      replacement: '.textContent()',
    },
    // jQuery .html() -> .innerHTML()
    {
      pattern: /\.html\(\)/g,
      replacement: '.innerHTML()',
    },
    // jQuery .attr('x') -> .getAttribute('x')
    {
      pattern: /\.attr\(['"]([^'"]+)['"]\)/g,
      replacement: ".getAttribute('$1')",
    },
  ],

  // Import transformations
  imports: [
    // Remove old imports and add Playwright imports
    {
      pattern: /const\s*\{\s*Builder[^}]*\}\s*=\s*require\(['"]selenium-webdriver['"]\);?/g,
      replacement: "import { test, expect } from '@playwright/test';",
    },
    {
      pattern: /import\s*\{[^}]*\}\s*from\s*['"]selenium-webdriver['"];?/g,
      replacement: "import { test, expect } from '@playwright/test';",
    },
    {
      pattern: /const\s+puppeteer\s*=\s*require\(['"]puppeteer['"]\);?/g,
      replacement: "import { test, expect } from '@playwright/test';",
    },
    {
      pattern: /import\s+puppeteer\s+from\s*['"]puppeteer['"];?/g,
      replacement: "import { test, expect } from '@playwright/test';",
    },
  ],
};

class TestMigrator {
  constructor(options = {}) {
    this.options = {
      outputDir: options.outputDir || 'tests',
      generateBDD: options.generateBDD !== false,
      preserveOriginal: options.preserveOriginal !== false,
      ...options,
    };
    this.warnings = [];
    this.errors = [];
  }

  async migrateFile(filePath) {
    const spinner = ora(`Migrating ${path.basename(filePath)}`).start();
    
    try {
      let content = fs.readFileSync(filePath, 'utf-8');
      const originalContent = content;
      
      // Apply all transformations
      content = this.applyTransformations(content);
      
      // Add necessary async/await
      content = this.ensureAsyncAwait(content);
      
      // Clean up duplicate awaits
      content = this.cleanupDuplicateAwaits(content);
      
      // Generate BDD structure if enabled
      let bddContent = null;
      if (this.options.generateBDD) {
        bddContent = this.generateBDDStructure(content, filePath);
      }
      
      spinner.succeed(`Migrated ${path.basename(filePath)}`);
      
      return {
        originalPath: filePath,
        migratedContent: content,
        bddContent,
        warnings: [...this.warnings],
        errors: [...this.errors],
      };
    } catch (error) {
      spinner.fail(`Failed to migrate ${path.basename(filePath)}`);
      this.errors.push({ file: filePath, error: error.message });
      throw error;
    }
  }

  applyTransformations(content) {
    // Apply transformations in order
    const categories = [
      'imports',
      'selectors',
      'navigation',
      'waits',
      'actions',
      'properties',
      'assertions',
    ];
    
    for (const category of categories) {
      const transforms = TRANSFORMATIONS[category];
      if (!transforms) continue;
      
      for (const transform of transforms) {
        if (transform.needsContext) {
          // Handle context-dependent transformations
          content = this.applyContextTransform(content, transform);
        } else {
          content = content.replace(transform.pattern, transform.replacement);
        }
      }
    }
    
    return content;
  }

  applyContextTransform(content, transform) {
    // For transforms that need to reference the previous statement
    // This is a simplified implementation
    return content.replace(transform.pattern, (match, ...groups) => {
      let replacement = transform.replacement;
      groups.forEach((group, i) => {
        replacement = replacement.replace(`$${i + 1}`, group);
      });
      // $PREV needs special handling based on context
      return replacement.replace('$PREV', 'locator');
    });
  }

  ensureAsyncAwait(content) {
    // Find function definitions that need to be async
    const playwrightMethods = [
      'page.goto',
      'page.click',
      'page.fill',
      'page.locator',
      'page.waitFor',
      'expect(',
      '.click()',
      '.fill(',
      '.textContent()',
      '.inputValue()',
      '.innerHTML()',
      '.getAttribute(',
      '.waitFor(',
      '.hover()',
      '.check()',
      '.uncheck()',
      '.selectOption(',
      '.focus()',
      '.blur()',
    ];
    
    // Check if line contains Playwright method without await
    const lines = content.split('\n');
    const processedLines = lines.map(line => {
      const hasPlaywrightMethod = playwrightMethods.some(method => 
        line.includes(method)
      );
      
      if (hasPlaywrightMethod && !line.includes('await ') && !line.includes('async ')) {
        // Add await if line contains assignment or is a statement
        if (line.match(/^\s*(const|let|var)\s+\w+\s*=/)) {
          // It's an assignment - add await after =
          return line.replace(/=\s*/, '= await ');
        } else if (line.match(/^\s*(page\.|expect\()/)) {
          // It's a statement - add await at beginning
          return line.replace(/^(\s*)/, '$1await ');
        }
      }
      
      return line;
    });
    
    return processedLines.join('\n');
  }

  cleanupDuplicateAwaits(content) {
    // Remove duplicate awaits
    content = content.replace(/await\s+await\s+/g, 'await ');
    
    // Remove await before non-async operations
    content = content.replace(/await\s+(true|false|null|undefined|\d+|['"][^'"]*['"])/g, '$1');
    
    return content;
  }

  generateBDDStructure(content, filePath) {
    const fileName = path.basename(filePath, path.extname(filePath));
    const featureName = this.toTitleCase(fileName.replace(/[.-]/g, ' '));
    
    // Extract test cases from content
    const tests = this.extractTests(content);
    
    // Generate feature file
    const featureContent = this.generateFeatureFile(featureName, tests);
    
    // Generate step definitions
    const stepsContent = this.generateStepDefinitions(tests);
    
    return {
      feature: featureContent,
      steps: stepsContent,
      featureFileName: `${fileName}.feature`,
      stepsFileName: `${fileName}.steps.ts`,
    };
  }

  extractTests(content) {
    const tests = [];
    
    // Match it() or test() blocks
    const testPattern = /(?:it|test)\s*\(\s*['"]([^'"]+)['"]\s*,\s*(?:async\s*)?\(?[^)]*\)?\s*(?:=>)?\s*\{/g;
    let match;
    
    while ((match = testPattern.exec(content)) !== null) {
      const testName = match[1];
      const startIndex = match.index + match[0].length;
      
      // Find the closing brace (simplified - doesn't handle nested braces well)
      let braceCount = 1;
      let endIndex = startIndex;
      
      while (braceCount > 0 && endIndex < content.length) {
        if (content[endIndex] === '{') braceCount++;
        if (content[endIndex] === '}') braceCount--;
        endIndex++;
      }
      
      const testBody = content.substring(startIndex, endIndex - 1);
      
      tests.push({
        name: testName,
        body: testBody,
        actions: this.extractActions(testBody),
      });
    }
    
    return tests;
  }

  extractActions(testBody) {
    const actions = [];
    
    // Extract navigation
    const gotoMatch = testBody.match(/page\.goto\(['"]([^'"]+)['"]\)/);
    if (gotoMatch) {
      actions.push({ type: 'navigation', url: gotoMatch[1] });
    }
    
    // Extract clicks
    const clickMatches = testBody.matchAll(/page\.locator\(['"]([^'"]+)['"]\)\.click\(\)/g);
    for (const match of clickMatches) {
      actions.push({ type: 'click', selector: match[1] });
    }
    
    // Extract fills
    const fillMatches = testBody.matchAll(/page\.locator\(['"]([^'"]+)['"]\)\.fill\(['"]([^'"]+)['"]\)/g);
    for (const match of fillMatches) {
      actions.push({ type: 'fill', selector: match[1], value: match[2] });
    }
    
    // Extract assertions
    const assertMatches = testBody.matchAll(/expect\([^)]+\)\.(toBeVisible|toHaveText|toContainText|toBeAttached)\(/g);
    for (const match of assertMatches) {
      actions.push({ type: 'assertion', assertionType: match[1] });
    }
    
    return actions;
  }

  generateFeatureFile(featureName, tests) {
    let feature = `@automated
Feature: ${featureName}
  As a user
  I want to verify the ${featureName.toLowerCase()} functionality
  So that I can ensure it works correctly

`;
    
    for (const test of tests) {
      feature += `  @migrated
  Scenario: ${test.name}
`;
      
      // Generate Given/When/Then from actions
      const steps = this.actionsToSteps(test.actions);
      for (const step of steps) {
        feature += `    ${step}\n`;
      }
      
      feature += '\n';
    }
    
    return feature;
  }

  actionsToSteps(actions) {
    const steps = [];
    let hasGiven = false;
    let hasWhen = false;
    
    for (const action of actions) {
      switch (action.type) {
        case 'navigation':
          if (!hasGiven) {
            steps.push(`Given I navigate to "${action.url}"`);
            hasGiven = true;
          } else {
            steps.push(`And I navigate to "${action.url}"`);
          }
          break;
          
        case 'click':
          if (!hasWhen) {
            steps.push(`When I click on "${action.selector}"`);
            hasWhen = true;
          } else {
            steps.push(`And I click on "${action.selector}"`);
          }
          break;
          
        case 'fill':
          if (!hasWhen) {
            steps.push(`When I enter "${action.value}" in "${action.selector}"`);
            hasWhen = true;
          } else {
            steps.push(`And I enter "${action.value}" in "${action.selector}"`);
          }
          break;
          
        case 'assertion':
          steps.push(`Then I should see the expected result`);
          break;
      }
    }
    
    // Ensure we have at least basic structure
    if (!hasGiven) steps.unshift('Given I am on the application');
    if (!hasWhen) steps.push('When I perform the action');
    if (!steps.some(s => s.startsWith('Then'))) {
      steps.push('Then I should see the expected result');
    }
    
    return steps;
  }

  generateStepDefinitions(tests) {
    let steps = `import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { ICustomWorld } from '../support/world';

// Navigation steps
Given('I navigate to {string}', async function (this: ICustomWorld, url: string) {
  await this.page!.goto(url);
});

Given('I am on the application', async function (this: ICustomWorld) {
  await this.page!.goto('/');
});

// Action steps
When('I click on {string}', async function (this: ICustomWorld, selector: string) {
  await this.page!.locator(selector).click();
});

When('I enter {string} in {string}', async function (this: ICustomWorld, value: string, selector: string) {
  await this.page!.locator(selector).fill(value);
});

When('I perform the action', async function (this: ICustomWorld) {
  // Placeholder - implement specific action
});

// Assertion steps
Then('I should see the expected result', async function (this: ICustomWorld) {
  // Placeholder - implement specific assertion
});

Then('I should see {string}', async function (this: ICustomWorld, text: string) {
  await expect(this.page!.getByText(text)).toBeVisible();
});

Then('the element {string} should be visible', async function (this: ICustomWorld, selector: string) {
  await expect(this.page!.locator(selector)).toBeVisible();
});

Then('the element {string} should contain {string}', async function (this: ICustomWorld, selector: string, text: string) {
  await expect(this.page!.locator(selector)).toContainText(text);
});

Then('the input {string} should have value {string}', async function (this: ICustomWorld, selector: string, value: string) {
  await expect(this.page!.locator(selector)).toHaveValue(value);
});

`;
    
    return steps;
  }

  toTitleCase(str) {
    return str.replace(/\w\S*/g, txt => 
      txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
    );
  }

  async saveResults(results, outputDir) {
    // Create output directories
    const featuresDir = path.join(outputDir, 'features');
    const stepsDir = path.join(outputDir, 'steps');
    const migratedDir = path.join(outputDir, 'migrated');
    
    fs.mkdirSync(featuresDir, { recursive: true });
    fs.mkdirSync(stepsDir, { recursive: true });
    fs.mkdirSync(migratedDir, { recursive: true });
    
    // Save migrated content
    const migratedFileName = path.basename(results.originalPath);
    fs.writeFileSync(
      path.join(migratedDir, migratedFileName),
      results.migratedContent
    );
    
    // Save BDD files if generated
    if (results.bddContent) {
      fs.writeFileSync(
        path.join(featuresDir, results.bddContent.featureFileName),
        results.bddContent.feature
      );
      
      fs.writeFileSync(
        path.join(stepsDir, results.bddContent.stepsFileName),
        results.bddContent.steps
      );
    }
    
    console.log(chalk.green(`  ✓ Saved migrated file to ${migratedDir}`));
    if (results.bddContent) {
      console.log(chalk.green(`  ✓ Saved feature file to ${featuresDir}`));
      console.log(chalk.green(`  ✓ Saved steps file to ${stepsDir}`));
    }
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  const sourceDir = args[0] || process.cwd();
  const outputDir = args[1] || path.join(sourceDir, 'tests');
  
  console.log(chalk.blue(`\nMigrating tests from: ${sourceDir}`));
  console.log(chalk.blue(`Output directory: ${outputDir}\n`));
  
  const migrator = new TestMigrator({ outputDir });
  
  // Find test files
  const testFiles = await glob([
    '**/*.test.js',
    '**/*.spec.js',
    '**/*.test.ts',
    '**/*.spec.ts',
  ], {
    cwd: sourceDir,
    ignore: ['**/node_modules/**', '**/tests/**', '**/.playwright/**'],
    absolute: true,
  });
  
  console.log(chalk.yellow(`Found ${testFiles.length} test files\n`));
  
  let successCount = 0;
  let errorCount = 0;
  
  for (const file of testFiles) {
    try {
      const results = await migrator.migrateFile(file);
      await migrator.saveResults(results, outputDir);
      successCount++;
    } catch (error) {
      console.error(chalk.red(`  ✗ Error: ${error.message}`));
      errorCount++;
    }
  }
  
  console.log(chalk.bold('\n═══════════════════════════════════════════════════════════'));
  console.log(chalk.bold.blue('                    MIGRATION COMPLETE'));
  console.log(chalk.bold('═══════════════════════════════════════════════════════════\n'));
  console.log(`  ${chalk.green('✓')} Successfully migrated: ${successCount} files`);
  console.log(`  ${chalk.red('✗')} Failed: ${errorCount} files`);
  console.log();
}

main().catch(error => {
  console.error(chalk.red('Migration failed:'), error);
  process.exit(1);
});

export { TestMigrator, TRANSFORMATIONS };
