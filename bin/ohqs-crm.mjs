#!/usr/bin/env node
import fs from "node:fs";
import {
  listCrmAdapters,
  exportToCrmCsv,
  exportToCrmJson,
  buildWebhookPayload,
  importFromCrmCsv,
} from "../adapters/index.mjs";

function usage() {
  process.stderr.write(
    [
      "Usage: ohqs-crm <command> [options]",
      "",
      "Commands:",
      "  list-adapters",
      "  export   --pack <pack_id> --target <crm> [--format csv|json] [--locale en|es] [--no-exclusions] [--override item=status]",
      "  webhook  --pack <pack_id> [--locale en|es] [--variant <id>] [--overlay <id>] [--project-ref <ref>] [--no-exclusions]",
      "  import   --target <crm> [--file <path>]   (reads stdin if --file is omitted)",
      "",
    ].join("\n")
  );
}

function parseArgs(argv) {
  const opts = { overrides: {}, includeExclusions: true, format: "csv", locale: "en" };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--no-exclusions") {
      opts.includeExclusions = false;
    } else if (a === "--pack") {
      opts.pack = argv[++i];
    } else if (a === "--target") {
      opts.target = argv[++i];
    } else if (a === "--format") {
      opts.format = argv[++i];
    } else if (a === "--locale") {
      opts.locale = argv[++i];
    } else if (a === "--variant") {
      opts.variantId = argv[++i];
    } else if (a === "--overlay") {
      opts.overlayId = argv[++i];
    } else if (a === "--project-ref") {
      opts.projectRef = argv[++i];
    } else if (a === "--file") {
      opts.file = argv[++i];
    } else if (a === "--override") {
      const pair = argv[++i] || "";
      const eq = pair.indexOf("=");
      if (eq <= 0) throw new RangeError(`Expected --override item_id=status, got: ${pair}`);
      opts.overrides[pair.slice(0, eq)] = pair.slice(eq + 1);
    } else {
      throw new RangeError(`Unknown option: ${a}`);
    }
  }
  return opts;
}

try {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === "-h" || cmd === "--help") {
    usage();
    process.exit(cmd ? 0 : 2);
  }
  if (cmd === "list-adapters") {
    process.stdout.write(JSON.stringify(listCrmAdapters(), null, 2) + "\n");
    process.exit(0);
  }
  const opts = parseArgs(rest);
  if (cmd === "export") {
    if (!opts.pack || !opts.target) throw new RangeError("export requires --pack and --target");
    const adapterOpts = {
      locale: opts.locale,
      includeExclusions: opts.includeExclusions,
      statusOverrides: opts.overrides,
    };
    if (opts.format === "csv") {
      process.stdout.write(exportToCrmCsv(opts.pack, opts.target, adapterOpts));
    } else if (opts.format === "json") {
      process.stdout.write(JSON.stringify(exportToCrmJson(opts.pack, opts.target, adapterOpts), null, 2) + "\n");
    } else {
      throw new RangeError(`Unsupported --format: ${opts.format}`);
    }
    process.exit(0);
  }
  if (cmd === "webhook") {
    if (!opts.pack) throw new RangeError("webhook requires --pack");
    const payload = buildWebhookPayload(opts.pack, {
      locale: opts.locale,
      includeExclusions: opts.includeExclusions,
      statusOverrides: opts.overrides,
      variantId: opts.variantId,
      overlayId: opts.overlayId,
      projectRef: opts.projectRef,
    });
    process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
    process.exit(0);
  }
  if (cmd === "import") {
    if (!opts.target) throw new RangeError("import requires --target");
    const csvText = opts.file ? fs.readFileSync(opts.file, "utf8") : fs.readFileSync(0, "utf8");
    process.stdout.write(JSON.stringify(importFromCrmCsv(opts.target, csvText), null, 2) + "\n");
    process.exit(0);
  }
  throw new RangeError(`Unknown command: ${cmd}`);
} catch (err) {
  process.stderr.write(`Error: ${err.message}\n`);
  process.exit(1);
}
