# Playwright BDD Migration Prompts for VS Code Copilot

Use these prompts with GitHub Copilot Chat in VS Code to automate your migration.

---

## 🚀 Quick Start Prompts

### Analyze Current Test Suite
```
@workspace Analyze all test files in this repository and create a migration report. 
Identify the testing framework currently used (Selenium, Cypress, Puppeteer, etc.), 
count the number of tests, and list any patterns that will require special handling 
during Playwright migration (iframes, shadow DOM, file uploads, etc.).
```

### Initialize Playwright BDD Project
```
@workspace Set up a complete Playwright BDD project structure. Create:
1. playwright.config.ts with playwright-bdd configuration
2. package.json with all required dependencies
3. tsconfig.json for TypeScript
4. A support/world.ts file for custom world
5. A support/hooks.ts file with Before/After hooks
6. A sample feature file and corresponding step definitions
```

---

## 📁 File-Level Migration Prompts

### Migrate Single Test File
```
@workspace /file:[path-to-test-file]

Migrate this test file to Playwright BDD format:
1. Convert all selectors to Playwright locators
2. Replace waits with Playwright auto-waiting
3. Convert assertions to Playwright expect
4. Create a .feature file with Gherkin scenarios
5. Create step definitions that implement the test logic
6. Ensure all operations use async/await properly
```

### Convert Cypress Test to Playwright
```
Convert this Cypress test to Playwright BDD:
- Replace cy.visit() with page.goto()
- Replace cy.get() with page.locator()
- Replace .should() assertions with expect().toBeVisible/toHaveText/etc
- Replace cy.intercept() with page.route()
- Handle the implicit waiting differently (Playwright auto-waits)
- Create Given/When/Then steps
```

### Convert Selenium Test to Playwright
```
Convert this Selenium WebDriver test to Playwright BDD:
- Replace driver.findElement(By.id/css/xpath) with page.locator()
- Replace driver.wait(until.elementLocated) with locator.waitFor()
- Replace driver.get() with page.goto()
- Remove explicit waits - Playwright handles this
- Convert ExpectedConditions to Playwright assertions
- Structure as BDD with feature files
```

### Convert Puppeteer Test to Playwright
```
Migrate this Puppeteer test to Playwright:
- Replace page.$() with page.locator()
- Replace page.waitForSelector() with locator.waitFor()
- Use web-first assertions instead of page.evaluate() for checks
- The API is similar but ensure async/await is correct
- Create BDD structure with feature and step files
```

---

## 🔧 Fix and Improve Prompts

### Fix Broken Test
```
@workspace This migrated test is failing. Analyze the error and fix it:
- Check for missing awaits
- Verify selector syntax is correct for Playwright
- Ensure assertions use web-first assertions
- Check for timing issues and add proper waiting if needed
- Verify the test structure matches Playwright BDD requirements
```

### Add Missing Awaits
```
Scan this file for missing await statements. In Playwright:
- page.goto() needs await
- locator.click() needs await
- locator.fill() needs await
- expect() with locator assertions needs await
- Any page or locator method that returns a Promise needs await
Add the missing awaits and ensure functions are async.
```

### Convert Hardcoded Waits to Proper Waiting
```
Find all hardcoded waits (setTimeout, sleep, waitForTimeout) in this file 
and replace them with proper Playwright waiting mechanisms:
- Use expect(locator).toBeVisible() instead of waiting for element
- Use page.waitForLoadState() for page loads
- Use page.waitForResponse() for API calls
- Use expect(locator).toPass() for custom retry logic
Comment each replacement explaining the improvement.
```

### Fix Selector Issues
```
Review and fix the selectors in this file:
- Replace jQuery-style :visible, :first, :eq() with Playwright equivalents
- Convert XPath selectors to CSS where possible for better performance
- Use getByRole, getByLabel, getByText for better accessibility
- Ensure selectors are resilient to UI changes
- Add comments for complex selectors explaining what they target
```

---

## 📝 Feature File Prompts

### Generate Feature File from Test
```
Analyze this test file and generate a Gherkin feature file:
- Extract the user journey and convert to scenarios
- Use descriptive Given/When/Then steps
- Add appropriate tags (@smoke, @regression, @wip)
- Include Background for common setup steps
- Create Scenario Outlines for data-driven tests
- Write steps that are reusable across features
```

### Improve Feature File
```
Review and improve this feature file:
- Ensure steps are written from the user's perspective
- Make steps reusable and not too specific
- Use proper Gherkin keywords (Given for context, When for action, Then for outcome)
- Add meaningful tags for test organization
- Consider adding Scenario Outlines for similar test cases
- Ensure the feature description explains the business value
```

### Create Feature from User Story
```
Create a Gherkin feature file for this user story: [paste user story]

Include:
- Feature description with As a/I want/So that
- Multiple scenarios covering happy path and edge cases
- Proper Given/When/Then structure
- Tags for categorization
- Examples for scenario outlines if data varies
```

---

## 🏗️ Step Definition Prompts

### Generate Step Definitions
```
Generate TypeScript step definitions for this feature file:
- Create step functions for each unique step
- Use parameterized steps where appropriate ({string}, {int})
- Implement the page interactions using Playwright locators
- Use web-first assertions for all Then steps
- Add proper TypeScript types
- Follow the ICustomWorld pattern for page access
```

### Create Page Object from Steps
```
Analyze these step definitions and extract a Page Object class:
- Create a class for the page being tested
- Move selectors to the class as properties
- Create methods for common actions
- Add methods for common verifications
- Make the class follow Playwright best practices
- Update step definitions to use the page object
```

### Make Steps Reusable
```
Refactor these step definitions to be more reusable:
- Parameterize hardcoded values
- Extract common patterns into helper functions
- Use data tables for complex data
- Create composite steps that call other steps
- Ensure steps work across different scenarios
```

---

## 🔄 Batch Operations Prompts

### Migrate All Tests in Directory
```
@workspace Migrate all test files in [directory path]:
1. Analyze each file's testing framework
2. Convert selectors, waits, and assertions
3. Generate feature files in tests/features/
4. Generate step definitions in tests/steps/
5. Create a migration report listing changes made
```

### Update All Imports
```
@workspace Update all imports across the test files:
- Remove old framework imports (selenium-webdriver, cypress, puppeteer)
- Add @playwright/test imports
- Add @cucumber/cucumber imports for BDD
- Update any helper/utility imports
- Ensure no duplicate or conflicting imports
```

### Standardize All Selectors
```
@workspace Review all test files and standardize selectors:
- Replace ID selectors with getByTestId where test IDs exist
- Use role-based selectors (getByRole) for interactive elements
- Use getByLabel for form fields
- Use getByText for buttons and links with visible text
- Document selectors that can't be improved
```

---

## 🐛 Debugging Prompts

### Debug Failing Test
```
This test is failing with error: [paste error]

Help me debug:
1. Explain what the error means
2. Identify the likely cause
3. Suggest fixes
4. Recommend ways to prevent this issue
5. Show how to add proper error handling
```

### Add Debug Logging
```
Add debug logging to this test to help troubleshoot failures:
- Log page URL before and after navigation
- Log element states before interactions
- Capture screenshots at key points
- Log network requests if relevant
- Add console.log with clear labels
```

### Create Test Report Analysis
```
@workspace Analyze the test results in [report path]:
- Identify patterns in failures
- Group failures by type (timeout, selector, assertion)
- Suggest fixes for common issues
- Prioritize fixes by impact
- Create tickets/issues for complex problems
```

---

## 📦 Package.json Prompts

### Update Package.json for Playwright BDD
```
Update package.json to support Playwright BDD:
- Add @playwright/test as devDependency
- Add playwright-bdd for BDD support
- Add @cucumber/cucumber for step definitions
- Add necessary TypeScript dependencies
- Create scripts for: test, test:headed, test:debug, test:report
- Add bddgen script for generating tests from features
```

### Add Missing Dependencies
```
Analyze this project and add any missing dependencies for Playwright BDD:
- Check if playwright-bdd version is compatible
- Add cucumber reporting dependencies
- Add any missing TypeScript types
- Ensure all peer dependencies are met
- Add development utilities (eslint-plugin-playwright, etc.)
```

---

## 🎯 Advanced Prompts

### Create Custom Fixtures
```
Create Playwright fixtures for this test suite:
- Analyze common setup/teardown patterns
- Create reusable fixtures for authentication
- Create fixtures for test data
- Create fixtures for API mocking
- Show how to use fixtures in tests
```

### Setup API Mocking
```
Convert the API mocking in this test to Playwright:
- Replace [old framework] intercepts with page.route()
- Create reusable mock handlers
- Set up fixtures for common API responses
- Handle dynamic responses based on request data
- Add network assertions where needed
```

### Configure Multi-Browser Testing
```
Configure this project for cross-browser testing:
- Set up projects for Chromium, Firefox, WebKit
- Add mobile viewport configurations
- Configure browser-specific settings
- Set up parallel execution
- Create browser-specific test tags if needed
```

### Add Visual Testing
```
Add visual regression testing to this Playwright suite:
- Configure screenshot comparison
- Set up baseline management
- Handle dynamic content (dates, animations)
- Configure threshold for acceptable differences
- Add visual testing to CI pipeline
```

---

## Usage Tips

1. **Be Specific**: Include file paths and specific details in your prompts
2. **Iterate**: Start with analysis, then migrate, then fix issues
3. **Context**: Use @workspace to give Copilot full project context
4. **Validation**: Always run tests after migration to verify
5. **Incremental**: Migrate one file at a time for complex projects

## Keyboard Shortcuts

- `Ctrl+Shift+I` / `Cmd+Shift+I` - Open Copilot Chat
- `Ctrl+I` / `Cmd+I` - Inline Copilot suggestions
- `/fix` - Quick fix for selected code
- `/explain` - Explain selected code
- `/tests` - Generate tests for selected code
