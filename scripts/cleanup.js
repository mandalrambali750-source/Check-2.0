#!/usr/bin/env node

/**
 * LightNode Production Cleanup Script
 * 
 * Purpose: Remove development artifacts and check for hardcoded secrets
 * 
 * Actions:
 * 1. Removes console.log statements (keeps console.error, console.warn)
 * 2. Checks for hardcoded secrets (JWT, passwords, API keys)
 * 3. Verifies environment variable usage
 * 4. Reports findings
 * 
 * Usage:
 *   node scripts/cleanup.js
 *   node scripts/cleanup.js --dry-run  (report only, no changes)
 *   node scripts/cleanup.js --check    (security check only)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// CONFIGURATION
// ============================================================================

const PATTERNS = {
  SENSITIVE_KEYS: [
    { pattern: /JWT_SECRET\s*[:=]\s*['"`]([^'"`]+)['"`]/, name: 'JWT_SECRET (hardcoded)' },
    { pattern: /SESSION_SECRET\s*[:=]\s*['"`]([^'"`]+)['"`]/, name: 'SESSION_SECRET (hardcoded)' },
    { pattern: /NODE_SECRET\s*[:=]\s*['"`]([^'"`]+)['"`]/, name: 'NODE_SECRET (hardcoded)' },
    { pattern: /password\s*[:=]\s*['"`]([^'"`]+)['"`]/i, name: 'Password (hardcoded)' },
    { pattern: /api[_-]?key\s*[:=]\s*['"`]([^'"`]+)['"`]/i, name: 'API Key (hardcoded)' },
    { pattern: /auth[_-]?token\s*[:=]\s*['"`]([^'"`]+)['"`]/i, name: 'Auth Token (hardcoded)' },
  ],

  HARDCODED_URLS: [
    { pattern: /['"`]http:\/\/localhost:\d+/g, name: 'Hardcoded localhost URL' },
    { pattern: /['"`]http:\/\/127\.0\.0\.1:\d+/g, name: 'Hardcoded 127.0.0.1 URL' },
    { pattern: /['"`]http:\/\/\d+\.\d+\.\d+\.\d+:\d+/g, name: 'Hardcoded IP address' },
  ],

  DEBUG_STATEMENTS: [
    { pattern: /console\.log\([^)]*\);?/g, name: 'console.log', allowKeep: false },
    { pattern: /console\.error\([^)]*\);?/g, name: 'console.error', allowKeep: true },
    { pattern: /console\.warn\([^)]*\);?/g, name: 'console.warn', allowKeep: true },
    { pattern: /console\.debug\([^)]*\);?/g, name: 'console.debug', allowKeep: false },
    { pattern: /debugger;/g, name: 'debugger statement', allowKeep: false },
  ],

  ENV_VARIABLE_USAGE: [
    { pattern: /process\.env\.([A-Z_]+)/g, name: 'process.env usage' },
    { pattern: /import\.meta\.env\.([A-Z_]+)/g, name: 'Vite env usage' },
  ],
};

const SKIP_DIRECTORIES = [
  'node_modules',
  '.git',
  '.next',
  'dist',
  'build',
  '.venv',
  'venv',
];

const SCAN_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.vue'];

// ============================================================================
// STATE
// ============================================================================

let stats = {
  filesProcessed: 0,
  filesModified: 0,
  secretsFound: [],
  hardcodedUrlsFound: [],
  debugStatementsRemoved: 0,
  envVariablesUsed: new Set(),
  errors: [],
};

const CLI_ARGS = process.argv.slice(2);
const DRY_RUN = CLI_ARGS.includes('--dry-run');
const SECURITY_CHECK_ONLY = CLI_ARGS.includes('--check');
const VERBOSE = CLI_ARGS.includes('--verbose');

// ============================================================================
// UTILITIES
// ============================================================================

function log(level, message) {
  const colors = {
    info: '\x1b[36m',    // Cyan
    success: '\x1b[32m', // Green
    warn: '\x1b[33m',    // Yellow
    error: '\x1b[31m',   // Red
    reset: '\x1b[0m',
  };

  const prefix = {
    info: 'ℹ️ ',
    success: '✅',
    warn: '⚠️ ',
    error: '❌',
  };

  const color = colors[level] || colors.info;
  console.log(`${color}${prefix[level]} ${message}${colors.reset}`);
}

function shouldSkipDirectory(dirPath) {
  return SKIP_DIRECTORIES.some(skip => dirPath.includes(path.sep + skip + path.sep) || dirPath.endsWith(path.sep + skip));
}

function shouldScanFile(filePath) {
  return SCAN_EXTENSIONS.some(ext => filePath.endsWith(ext));
}

// ============================================================================
// SECURITY CHECKS
// ============================================================================

function checkForSecrets(content, filePath) {
  const findings = [];

  PATTERNS.SENSITIVE_KEYS.forEach(({ pattern, name }) => {
    const match = content.match(pattern);
    if (match) {
      findings.push({ type: name, file: filePath, match: match[0] });
      stats.secretsFound.push({ file: filePath, type: name });
    }
  });

  return findings;
}

function checkForHardcodedUrls(content, filePath) {
  const findings = [];

  PATTERNS.HARDCODED_URLS.forEach(({ pattern, name }) => {
    const matches = content.match(pattern);
    if (matches) {
      matches.forEach(match => {
        findings.push({ type: name, file: filePath, match });
        stats.hardcodedUrlsFound.push({ file: filePath, type: name, url: match });
      });
    }
  });

  return findings;
}

function checkEnvironmentVariables(content) {
  const envPattern = /process\.env\.([A-Z_]+)|import\.meta\.env\.([A-Z_]+)/g;
  let match;

  while ((match = envPattern.exec(content)) !== null) {
    const envVar = match[1] || match[2];
    if (envVar) {
      stats.envVariablesUsed.add(envVar);
    }
  }
}

// ============================================================================
// CODE CLEANUP
// ============================================================================

function removeDebugStatements(content, filePath) {
  let cleaned = content;
  let removed = 0;

  PATTERNS.DEBUG_STATEMENTS.forEach(({ pattern, allowKeep }) => {
    if (allowKeep) return; // Don't remove console.error, console.warn

    const matches = content.match(pattern);
    if (matches) {
      removed += matches.length;
      cleaned = cleaned.replace(pattern, '');
    }
  });

  if (removed > 0) {
    stats.debugStatementsRemoved += removed;
    if (VERBOSE) {
      log('success', `Removed ${removed} debug statement(s) from ${path.basename(filePath)}`);
    }
  }

  return { cleaned, removed };
}

// ============================================================================
// MAIN SCANNING LOGIC
// ============================================================================

function scanDirectory(directory) {
  try {
    const files = fs.readdirSync(directory);

    files.forEach(file => {
      const filePath = path.join(directory, file);

      try {
        const stats = fs.statSync(filePath);

        if (stats.isDirectory()) {
          if (!shouldSkipDirectory(filePath)) {
            scanDirectory(filePath);
          }
        } else if (shouldScanFile(filePath)) {
          scanFile(filePath);
        }
      } catch (error) {
        stats.errors.push({ file: filePath, error: error.message });
      }
    });
  } catch (error) {
    log('error', `Failed to read directory ${directory}: ${error.message}`);
  }
}

function scanFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    stats.filesProcessed++;

    // 1. Security checks (always run)
    const secretFindings = checkForSecrets(content, filePath);
    const urlFindings = checkForHardcodedUrls(content, filePath);

    if (secretFindings.length > 0) {
      secretFindings.forEach(({ type, file, match }) => {
        log('error', `🔐 SECURITY ISSUE: ${type} found in ${path.relative(process.cwd(), file)}`);
        if (VERBOSE) console.log(`   Match: ${match.substring(0, 50)}...`);
      });
    }

    if (urlFindings.length > 0) {
      urlFindings.forEach(({ type, file, match }) => {
        log('warn', `⚠️ ${type} found in ${path.relative(process.cwd(), file)}: ${match}`);
      });
    }

    // 2. Environment variable analysis
    checkEnvironmentVariables(content);

    // 3. Code cleanup (unless security check only)
    if (!SECURITY_CHECK_ONLY) {
      const { cleaned, removed } = removeDebugStatements(content, filePath);

      if (removed > 0 && !DRY_RUN) {
        fs.writeFileSync(filePath, cleaned);
        stats.filesModified++;
        log('success', `Cleaned ${removed} debug statements from ${path.relative(process.cwd(), filePath)}`);
      } else if (removed > 0 && DRY_RUN) {
        log('info', `[DRY-RUN] Would remove ${removed} debug statements from ${path.basename(filePath)}`);
      }
    }
  } catch (error) {
    stats.errors.push({ file: filePath, error: error.message });
  }
}

// ============================================================================
// REPORT GENERATION
// ============================================================================

function generateReport() {
  console.log('\n');
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║          PRODUCTION CLEANUP & SECURITY AUDIT REPORT             ║');
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log('');

  // Summary
  console.log('📊 SCAN SUMMARY');
  console.log('─'.repeat(60));
  console.log(`  Files Processed:      ${stats.filesProcessed}`);
  console.log(`  Files Modified:       ${stats.filesModified}`);
  console.log(`  Debug Statements:     ${stats.debugStatementsRemoved} removed`);
  console.log('');

  // Security Findings
  console.log('🔐 SECURITY FINDINGS');
  console.log('─'.repeat(60));
  if (stats.secretsFound.length === 0) {
    log('success', 'No hardcoded secrets found');
  } else {
    log('error', `⚠️ ${stats.secretsFound.length} potential security issue(s) found:`);
    stats.secretsFound.forEach(({ file, type }) => {
      console.log(`   • ${type} in ${path.relative(process.cwd(), file)}`);
    });
    console.log('\n   ACTION REQUIRED: Move secrets to .env file immediately!');
  }
  console.log('');

  // Hardcoded URLs
  console.log('🔗 HARDCODED URLs (should use environment variables)');
  console.log('─'.repeat(60));
  if (stats.hardcodedUrlsFound.length === 0) {
    log('success', 'No hardcoded URLs found');
  } else {
    log('warn', `${stats.hardcodedUrlsFound.length} hardcoded URL(s) found:`);
    stats.hardcodedUrlsFound.forEach(({ file, type, url }) => {
      console.log(`   • ${type}: ${url.substring(0, 40)}... in ${path.relative(process.cwd(), file)}`);
    });
    console.log('\n   RECOMMENDATION: Use VITE_API_URL or process.env variables');
  }
  console.log('');

  // Environment Variables
  console.log('📝 ENVIRONMENT VARIABLES USED');
  console.log('─'.repeat(60));
  if (stats.envVariablesUsed.size === 0) {
    log('warn', 'No environment variables found in code');
  } else {
    const envArray = Array.from(stats.envVariablesUsed).sort();
    console.log(`  Total unique variables: ${envArray.length}`);
    console.log('  Variables found:');
    envArray.forEach(env => {
      console.log(`    • ${env}`);
    });
  }
  console.log('');

  // Errors
  if (stats.errors.length > 0) {
    console.log('❌ ERRORS DURING SCAN');
    console.log('─'.repeat(60));
    stats.errors.forEach(({ file, error }) => {
      console.log(`   • ${file}: ${error}`);
    });
    console.log('');
  }

  // Final Recommendation
  console.log('📋 RECOMMENDATIONS');
  console.log('─'.repeat(60));

  const hasSecurityIssues = stats.secretsFound.length > 0;
  const hasHardcodedUrls = stats.hardcodedUrlsFound.length > 0;

  if (hasSecurityIssues) {
    log('error', 'SECURITY ISSUES FOUND - DO NOT DEPLOY');
    console.log('   1. Move all hardcoded secrets to .env');
    console.log('   2. Update code to use process.env or VITE_API_URL');
    console.log('   3. Re-run this script to verify');
  } else if (hasHardcodedUrls) {
    log('warn', 'Hardcoded URLs detected - Recommend fixing before deploy');
  } else {
    log('success', 'Code is ready for production');
  }

  console.log('');
  console.log('═'.repeat(60));
  console.log('');

  // Return status
  return {
    ready: !hasSecurityIssues,
    hasWarnings: hasHardcodedUrls,
  };
}

// ============================================================================
// ENTRY POINT
// ============================================================================

async function main() {
  console.log('');
  log('info', '🚀 Starting Production Cleanup & Security Audit...');
  console.log('');

  if (DRY_RUN) {
    log('info', 'Running in DRY-RUN mode - no files will be modified');
  }
  if (SECURITY_CHECK_ONLY) {
    log('info', 'Running security check only - no cleanup');
  }

  // Scan source files
  const sourceDir = './src';
  if (fs.existsSync(sourceDir)) {
    scanDirectory(sourceDir);
  }

  const backendDir = './backend';
  if (fs.existsSync(backendDir)) {
    scanDirectory(backendDir);
  }

  // Generate report
  const result = generateReport();

  // Exit with appropriate code
  if (!result.ready) {
    process.exit(1); // Security issues found
  } else if (result.hasWarnings) {
    process.exit(0); // Warnings but deployable
  } else {
    process.exit(0); // All good
  }
}

// Run if executed directly
main().catch(error => {
  log('error', `Fatal error: ${error.message}`);
  process.exit(1);
});
