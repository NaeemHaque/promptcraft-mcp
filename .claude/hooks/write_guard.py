#!/usr/bin/env python3
"""
PreToolUse hook — Write/Edit path guard for FluentMembers development.

Prevents Claude from writing files outside allowed project directories.
Allows writes to temp directories for debugging scripts.

Output format: JSON with hookSpecificOutput.permissionDecision + reason.
Exit code is always 0; the decision lives in the JSON.
"""

import json
import os
import sys

ALLOWED_ROOTS = [
    "/Volumes/Projects/dev/wp-content/plugins/fluent-members/",
    "/Volumes/Projects/dev/wp-content/plugins/fluent-members-pro/",
]

# Temp dirs are OK for debug scripts, scratch files
TEMP_ROOTS = [
    "/tmp/",
    "/private/tmp/",
    "/var/folders/",
    "/private/var/folders/",
]


def classify(file_path: str) -> tuple:
    """Classify a write/edit path as allow/ask/deny."""

    if not file_path:
        return "allow", "no file_path in input"

    resolved = os.path.realpath(file_path)

    for root in ALLOWED_ROOTS:
        if resolved.startswith(root):
            return "allow", f"inside project root: {root}"

    for root in TEMP_ROOTS:
        if resolved.startswith(root):
            return "allow", f"temp directory: {root}"

    return "ask", f"outside project — resolved to: {resolved}"


def main():
    try:
        payload = json.load(sys.stdin)
    except json.JSONDecodeError:
        result = {
            "hookSpecificOutput": {
                "permissionDecision": "allow",
                "reason": "write_guard: failed to parse input",
            }
        }
        print(json.dumps(result))
        sys.exit(0)

    tool_input = payload.get("tool_input", {})
    file_path = tool_input.get("file_path", "")

    decision, reason = classify(file_path)

    output = {
        "hookSpecificOutput": {
            "permissionDecision": decision,
            "reason": f"write_guard: {reason}",
        }
    }
    print(json.dumps(output))
    sys.exit(0)


if __name__ == "__main__":
    main()
