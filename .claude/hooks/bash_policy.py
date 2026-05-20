#!/usr/bin/env python3
"""
PreToolUse hook — Bash command policy gate for FluentMembers plugin development.

Classifies every Bash tool call as:
  - deny  : blocked outright (truly destructive, irreversible operations)
  - ask   : pauses and asks user to confirm
  - allow : passes through silently

Output format: JSON with hookSpecificOutput.permissionDecision + reason.
Exit code is always 0; the decision lives in the JSON.
"""

import json
import re
import sys


# ── Project paths ────────────────────────────────────────────────────────────

PROJECT_ROOT = "/Volumes/Projects/dev/wp-content/plugins/fluent-members"
PRO_ROOT = "/Volumes/Projects/dev/wp-content/plugins/fluent-members-pro"


# ── Patterns ─────────────────────────────────────────────────────────────────

# Block immediately — no recovery possible
PATTERNS_DENY = [
    r"\brm\s+-rf\s+/\s*$",                    # rm -rf filesystem root
    r"\brm\s+-rf\s+/[^/\s]+\s*$",             # rm -rf /something (top-level only)
    r"\bgit\s+push\s+--force\s+.*\b(main|master)\b",  # force push to main/master
    r"\bDROP\s+DATABASE\b",                    # drop entire database
    r"\bwp\s+db\s+drop\b",                     # WP-CLI drop database
    r"\bwp\s+site\s+delete\b",                 # WP multisite — delete site
]

# Require explicit user confirmation
PATTERNS_ASK = [
    # Git — potentially destructive or public-facing
    r"\bgit\s+push\b",
    r"\bgit\s+reset\s+--hard\b",
    r"\bgit\s+clean\s+-[a-z]*f",
    r"\bgit\s+branch\s+-[Dd]\b",
    r"\bgit\s+checkout\s+--\s",                # discard file changes (not branch switch)
    r"\bgit\s+restore\b",
    r"\bgit\s+rebase\b",
    r"\bgit\s+stash\s+drop\b",

    # File deletions
    r"\brm\s+-rf\b",
    r"\brm\s+-r\b",
    r"\brm\s+.*\.(php|vue|js|scss|json)\b",   # single file deletion of source files
    r"\btruncate\b",

    # npm / composer — changes lock files or publishes
    r"\bnpm\s+publish\b",
    r"\bnpm\s+install\b",                      # changes package-lock.json
    r"\bcomposer\s+update\b",                  # changes composer.lock
    r"\bcomposer\s+require\b",                 # adds dependency
    r"\bcomposer\s+remove\b",                  # removes dependency

    # Database / WP-CLI — destructive
    r"\bwp\s+db\s+reset\b",
    r"\bwp\s+plugin\s+delete\b",
    r"\bwp\s+plugin\s+deactivate\b",
    r"\bwp\s+option\s+delete\b",
    r"\bwp\s+user\s+delete\b",
    r"\bDROP\s+TABLE\b",
    r"\bTRUNCATE\s+TABLE\b",
    r"\bDELETE\s+FROM\b(?!.*\bWHERE\b)",      # DELETE without WHERE clause

    # Privilege escalation
    r"\bsudo\b",
    r"\bchmod\s+777\b",
    r"\bchown\b",

    # Network / piped execution — remote code execution risk
    r"\bcurl\b.*\|\s*(ba)?sh\b",
    r"\bwget\b.*\|\s*(ba)?sh\b",
    r"\beval\b",

    # Process management
    r"\bkill\s+-9\b",
    r"\bpkill\b",

    # System file writes
    r"\b>\s*/etc/\b",
]


def classify(command: str) -> tuple:
    """Classify a bash command as deny/ask/allow."""

    for pattern in PATTERNS_DENY:
        if re.search(pattern, command, re.IGNORECASE):
            return "deny", f"blocked — matches destructive pattern: {pattern}"

    for pattern in PATTERNS_ASK:
        if re.search(pattern, command, re.IGNORECASE):
            return "ask", f"needs confirmation — matches sensitive pattern: {pattern}"

    return "allow", "default allow"


def main():
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        # Can't parse input — allow by default so we don't block everything
        result = {
            "hookSpecificOutput": {
                "permissionDecision": "allow",
                "reason": "bash_policy: failed to parse input",
            }
        }
        print(json.dumps(result))
        sys.exit(0)

    tool_input = payload.get("tool_input", {})
    command = tool_input.get("command", "")

    decision, reason = classify(command)

    output = {
        "hookSpecificOutput": {
            "permissionDecision": decision,
            "reason": f"bash_policy: {reason}",
        }
    }
    print(json.dumps(output))
    sys.exit(0)


if __name__ == "__main__":
    main()
