#!/usr/bin/env node

/**
 * Test Analyzer Script
 * Analyzes existing test files and generates a migration report
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';
import chalk from 'chalk';

const PATTERNS = {
  // Selenium/WebDriver patterns
  selenium: {
    imports: [
      /require\(['"]selenium-webdriver['"]\)/,
      /from ['"]selenium-webdriver['"]/,
      /require\(['"]webdriver['"]\)/,
    ],
    methods: [
      /driver\.findElement/g,
      /driver\.findElements/g,
      /By\.id\(/g,
      /By\.css\(/g,
      /By\.xpath\(/g,
      /driver\.wait/g,
      /driver\.sleep/g,
      /driver\.get\(/g,
      /driver\.navigate/g,
      /ExpectedConditions\./g,
      /EC\./g,
    ],
  },
  
  // Cypress patterns
  cypress: {
    imports: [
      /cy\./,
      /Cypress\./,
    ],
    methods: [
      /cy\.visit\(/g,
      /cy\.get\(/g,
      /cy\.contains\(/g,
      /cy\.click\(/g,
      /cy\.type\(/g,
      /cy\.wait\(/g,
      /cy\.intercept\(/g,
      /cy\.request\(/g,
      /\.should\(/g,
      /\.then\(/g,
    ],
  },
  
  // Puppeteer patterns
  puppeteer: {
    imports: [
      /require\(['"]puppeteer['"]\)/,
      /from ['"]puppeteer['"]/,
    ],
    methods: [
      /page\.\$\(/g,
      /page\.\$\$\(/g,
      /page\.click\(/g,
      /page\.type\(/g,
      /page\.goto\(/g,
      /page\.waitFor/g,
      /page\.evaluate\(/g,
      /page\.waitForSelector\(/g,
      /page\.waitForNavigation\(/g,
    ],
  },
  
  // TestCafe patterns
  testcafe: {
    imports: [
      /from ['"]testcafe['"]/,
      /require\(['"]testcafe['"]\)/,
    ],
    methods: [
      /Selector\(/g,
      /ClientFunction\(/g,
      /fixture\s*`/g,
      /test\s*`/g,
      /\.click\(/g,
      /\.typeText\(/g,
      /\.expect\(/g,
    ],
  },
  
  // Native browser JS patterns
  browserJS: {
    imports: [],
    methods: [
      /document\.getElementById\(/g,
      /document\.querySelector\(/g,
      /document\.querySelectorAll\(/g,
      /document\.getElementsByClassName\(/g,
      /document\.getElementsByTagName\(/g,
      /\.addEventListener\(/g,
      /\.removeEventListener\(/g,
      /\.innerHTML/g,
      /\.innerText/g,
      /\.textContent/g,
      /\.value\s*=/g,
      /\.click\(\)/g,
      /\.focus\(\)/g,
      /\.blur\(\)/g,
      /\.submit\(\)/g,
      /window\.location/g,
      /window\.open\(/g,
      /localStorage\./g,
      /sessionStorage\./g,
      /XMLHttpRequest/g,
      /fetch\(/g,
    ],
  },
  
  // jQuery patterns
  jquery: {
    imports: [
      /\$\(/,
      /jQuery\(/,
    ],
    methods: [
      /\$\(['"][^'"]+['"]\)/g,
      /\.find\(/g,
      /\.children\(/g,
      /\.parent\(/g,
      /\.siblings\(/g,
      /\.closest\(/g,
      /\.val\(/g,
      /\.text\(/g,
      /\.html\(/g,
      /\.attr\(/g,
      /\.prop\(/g,
      /\.css\(/g,
      /\.addClass\(/g,
      /\.removeClass\(/g,
      /\.toggle/g,
      /\.show\(/g,
      /\.hide\(/g,
      /\.fadeIn/g,
      /\.fadeOut/g,
      /\.animate\(/g,
      /\.ajax\(/g,
      /\.get\(/g,
      /\.post\(/g,
    ],
  },
  
  // Problematic patterns that need special handling
  problematic: {
    timeouts: [
      /setTimeout\(/g,
      /setInterval\(/g,
      /sleep\(/g,
      /\.wait\(\d+\)/g,
    ],
    iframes: [
      /\.contentDocument/g,
      /\.contentWindow/g,
      /frames\[/g,
    ],
    shadowDOM: [
      /\.shadowRoot/g,
      /attachShadow\(/g,
    ],
    popups: [
      /window\.open\(/g,
      /window\.alert\(/g,
      /window\.confirm\(/g,
      /window\.prompt\(/g,
    ],
    fileOperations: [
      /input.*type.*file/gi,
      /\.files\[/g,
      /FileReader/g,
      /Blob\(/g,
    ],
  },
};

class TestAnalyzer {
  constructor(sourceDir) {
    this.sourceDir = sourceDir;
    this.results = {
      files: [],
      summary: {
        total: 0,
        byFramework: {},
        problematicPatterns: {},
        estimatedEffort: 0,
      },
    };
  }

  async analyze() {
    const testFiles = await this.findTestFiles();
    
    console.log(chalk.blue(`\nFound ${testFiles.length} test files to analyze\n`));
    
    for (const file of testFiles) {
      const analysis = await this.analyzeFile(file);
      this.results.files.push(analysis);
    }
    
    this.generateSummary();
    return this.results;
  }

  async findTestFiles() {
    const patterns = [
      '**/*.test.js',
      '**/*.spec.js',
      '**/*.test.ts',
      '**/*.spec.ts',
      '**/test/**/*.js',
      '**/test/**/*.ts',
      '**/tests/**/*.js',
      '**/tests/**/*.ts',
      '**/e2e/**/*.js',
      '**/e2e/**/*.ts',
      '**/__tests__/**/*.js',
      '**/__tests__/**/*.ts',
      '**/cypress/**/*.js',
      '**/cypress/**/*.ts',
    ];
    
    const ignore = [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/.playwright/**',
      '**/playwright-report/**',
    ];
    
    const files = await glob(patterns, {
      cwd: this.sourceDir,
      ignore,
      absolute: true,
    });
    
    return files;
  }

  async analyzeFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf-8');
    const relativePath = path.relative(this.sourceDir, filePath);
    
    const analysis = {
      path: relativePath,
      absolutePath: filePath,
      framework: this.detectFramework(content),
      patterns: {
        selectors: [],
        waits: [],
        assertions: [],
        navigation: [],
        problematic: [],
      },
      lineCount: content.split('\n').length,
      testCount: this.countTests(content),
      complexity: 'low',
      migrationNotes: [],
    };
    
    // Analyze patterns
    this.analyzePatterns(content, analysis);
    
    // Determine complexity
    analysis.complexity = this.calculateComplexity(analysis);
    
    // Generate migration notes
    analysis.migrationNotes = this.generateMigrationNotes(analysis);
    
    return analysis;
  }

  detectFramework(content) {
    for (const [framework, { imports, methods }] of Object.entries(PATTERNS)) {
      if (framework === 'problematic') continue;
      
      // Check imports first
      for (const pattern of imports) {
        if (pattern.test(content)) {
          return framework;
        }
      }
      
      // Then check method usage density
      let methodMatches = 0;
      for (const pattern of methods) {
        const matches = content.match(pattern);
        if (matches) {
          methodMatches += matches.length;
        }
      }
      
      if (methodMatches > 5) {
        return framework;
      }
    }
    
    return 'unknown';
  }

  analyzePatterns(content, analysis) {
    // Find all selector patterns
    const selectorPatterns = [
      { regex: /getElementById\(['"]([^'"]+)['"]\)/g, type: 'id' },
      { regex: /querySelector\(['"]([^'"]+)['"]\)/g, type: 'css' },
      { regex: /querySelectorAll\(['"]([^'"]+)['"]\)/g, type: 'css-all' },
      { regex: /By\.id\(['"]([^'"]+)['"]\)/g, type: 'selenium-id' },
      { regex: /By\.css\(['"]([^'"]+)['"]\)/g, type: 'selenium-css' },
      { regex: /By\.xpath\(['"]([^'"]+)['"]\)/g, type: 'selenium-xpath' },
      { regex: /cy\.get\(['"]([^'"]+)['"]\)/g, type: 'cypress' },
      { regex: /\$\(['"]([^'"]+)['"]\)/g, type: 'jquery' },
    ];
    
    for (const { regex, type } of selectorPatterns) {
      let match;
      while ((match = regex.exec(content)) !== null) {
        analysis.patterns.selectors.push({
          type,
          selector: match[1],
          line: this.getLineNumber(content, match.index),
        });
      }
    }
    
    // Find problematic patterns
    for (const [category, patterns] of Object.entries(PATTERNS.problematic)) {
      for (const pattern of patterns) {
        let match;
        const regex = new RegExp(pattern.source, pattern.flags);
        while ((match = regex.exec(content)) !== null) {
          analysis.patterns.problematic.push({
            category,
            match: match[0],
            line: this.getLineNumber(content, match.index),
          });
        }
      }
    }
  }

  getLineNumber(content, index) {
    return content.substring(0, index).split('\n').length;
  }

  countTests(content) {
    const testPatterns = [
      /it\s*\(/g,
      /test\s*\(/g,
      /it\s*`/g,
      /test\s*`/g,
      /describe\s*\(/g,
      /context\s*\(/g,
    ];
    
    let count = 0;
    for (const pattern of testPatterns) {
      const matches = content.match(pattern);
      if (matches) {
        count += matches.length;
      }
    }
    
    return count;
  }

  calculateComplexity(analysis) {
    let score = 0;
    
    // Base complexity from line count
    if (analysis.lineCount > 500) score += 3;
    else if (analysis.lineCount > 200) score += 2;
    else if (analysis.lineCount > 100) score += 1;
    
    // Complexity from problematic patterns
    score += analysis.patterns.problematic.length;
    
    // Complexity from test count
    if (analysis.testCount > 20) score += 2;
    else if (analysis.testCount > 10) score += 1;
    
    // Complexity from framework
    if (analysis.framework === 'selenium') score += 2;
    if (analysis.framework === 'unknown') score += 3;
    
    if (score >= 8) return 'high';
    if (score >= 4) return 'medium';
    return 'low';
  }

  generateMigrationNotes(analysis) {
    const notes = [];
    
    // Framework-specific notes
    switch (analysis.framework) {
      case 'selenium':
        notes.push('Convert WebDriver commands to Playwright page methods');
        notes.push('Replace ExpectedConditions with Playwright auto-waiting');
        break;
      case 'cypress':
        notes.push('Convert cy.* commands to async Playwright methods');
        notes.push('Replace .should() with expect() assertions');
        notes.push('Handle Cypress command chaining differently');
        break;
      case 'puppeteer':
        notes.push('Similar API - focus on auto-waiting improvements');
        notes.push('Replace page.$() with page.locator()');
        break;
      case 'jquery':
        notes.push('Replace jQuery selectors with Playwright locators');
        notes.push('Convert jQuery DOM manipulation to Playwright actions');
        break;
      case 'browserJS':
        notes.push('Convert document.* selectors to page.locator()');
        notes.push('Replace synchronous operations with async/await');
        break;
    }
    
    // Problematic pattern notes
    const problematicCategories = [...new Set(
      analysis.patterns.problematic.map(p => p.category)
    )];
    
    for (const category of problematicCategories) {
      switch (category) {
        case 'timeouts':
          notes.push('Replace setTimeout/sleep with proper waiting mechanisms');
          break;
        case 'iframes':
          notes.push('Use page.frameLocator() for iframe handling');
          break;
        case 'shadowDOM':
          notes.push('Playwright auto-pierces shadow DOM - review selectors');
          break;
        case 'popups':
          notes.push('Use page.on("dialog") for alert/confirm/prompt');
          notes.push('Use context.waitForEvent("page") for new windows');
          break;
        case 'fileOperations':
          notes.push('Use setInputFiles() for file uploads');
          break;
      }
    }
    
    return notes;
  }

  generateSummary() {
    this.results.summary.total = this.results.files.length;
    
    // Count by framework
    for (const file of this.results.files) {
      this.results.summary.byFramework[file.framework] = 
        (this.results.summary.byFramework[file.framework] || 0) + 1;
    }
    
    // Count problematic patterns
    for (const file of this.results.files) {
      for (const problem of file.patterns.problematic) {
        this.results.summary.problematicPatterns[problem.category] = 
          (this.results.summary.problematicPatterns[problem.category] || 0) + 1;
      }
    }
    
    // Estimate effort (in hours)
    for (const file of this.results.files) {
      switch (file.complexity) {
        case 'high':
          this.results.summary.estimatedEffort += 4;
          break;
        case 'medium':
          this.results.summary.estimatedEffort += 2;
          break;
        case 'low':
          this.results.summary.estimatedEffort += 0.5;
          break;
      }
    }
  }

  printReport() {
    console.log(chalk.bold('\n═══════════════════════════════════════════════════════════'));
    console.log(chalk.bold.blue('                    MIGRATION ANALYSIS REPORT'));
    console.log(chalk.bold('═══════════════════════════════════════════════════════════\n'));
    
    // Summary
    console.log(chalk.bold.yellow('SUMMARY'));
    console.log(chalk.gray('─'.repeat(50)));
    console.log(`Total test files: ${chalk.cyan(this.results.summary.total)}`);
    console.log(`Estimated effort: ${chalk.cyan(this.results.summary.estimatedEffort + ' hours')}`);
    console.log();
    
    // By framework
    console.log(chalk.bold.yellow('FILES BY FRAMEWORK'));
    console.log(chalk.gray('─'.repeat(50)));
    for (const [framework, count] of Object.entries(this.results.summary.byFramework)) {
      console.log(`  ${framework}: ${chalk.cyan(count)}`);
    }
    console.log();
    
    // Problematic patterns
    if (Object.keys(this.results.summary.problematicPatterns).length > 0) {
      console.log(chalk.bold.yellow('PATTERNS REQUIRING SPECIAL HANDLING'));
      console.log(chalk.gray('─'.repeat(50)));
      for (const [pattern, count] of Object.entries(this.results.summary.problematicPatterns)) {
        console.log(`  ${pattern}: ${chalk.red(count)} occurrences`);
      }
      console.log();
    }
    
    // File details
    console.log(chalk.bold.yellow('FILE DETAILS'));
    console.log(chalk.gray('─'.repeat(50)));
    
    for (const file of this.results.files) {
      const complexityColor = {
        high: chalk.red,
        medium: chalk.yellow,
        low: chalk.green,
      }[file.complexity];
      
      console.log(`\n${chalk.bold(file.path)}`);
      console.log(`  Framework: ${chalk.cyan(file.framework)}`);
      console.log(`  Lines: ${file.lineCount} | Tests: ${file.testCount}`);
      console.log(`  Complexity: ${complexityColor(file.complexity)}`);
      
      if (file.migrationNotes.length > 0) {
        console.log(chalk.gray('  Migration notes:'));
        for (const note of file.migrationNotes) {
          console.log(chalk.gray(`    • ${note}`));
        }
      }
    }
    
    console.log(chalk.bold('\n═══════════════════════════════════════════════════════════\n'));
  }

  saveReport(outputPath) {
    fs.writeFileSync(outputPath, JSON.stringify(this.results, null, 2));
    console.log(chalk.green(`\nReport saved to: ${outputPath}`));
  }
}

// Main execution
const sourceDir = process.argv[2] || process.cwd();
const analyzer = new TestAnalyzer(sourceDir);

console.log(chalk.blue(`\nAnalyzing tests in: ${sourceDir}`));

analyzer.analyze().then(() => {
  analyzer.printReport();
  analyzer.saveReport(path.join(sourceDir, 'migration-report.json'));
}).catch(error => {
  console.error(chalk.red('Analysis failed:'), error);
  process.exit(1);
});
