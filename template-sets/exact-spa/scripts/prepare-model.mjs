// Prepares the copy of a ZDL that a generated project keeps: node prepare-model.mjs <zdl> --apis | --http
//   - --apis: adds `apis { openapi(provider) ... }` when the model has none: the templates read the OpenAPI through it
//   - --http (before it, when the model has no openapi.yml): adds @rest, @get, @post... to the @ui services without them, because
//     ZDLToOpenAPIPlugin writes no operation for a method without an HTTP annotation
import { readFileSync, writeFileSync } from "node:fs";

const [file, step] = process.argv.slice(2);
let text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");

if (step === "--apis" && !/openapi\(provider\)/.test(text)) {
  const config = /^config\s*\{[\s\S]*?^\}\n/m;
  if (!config.test(text)) throw new Error(`${file}: no config block`);
  text = text.replace(config, (block) => `${block}\napis {\n    openapi(provider) RestApi {\n        uri "openapi.yml"\n    }\n}\n`);
}

const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

// the annotation of a method; `taken` has those of its service, as two methods cannot have the same verb and path
function http({ name, params, result, annotations, aggregate, naturalId }, taken) {
  const action = kebab(name.replace(aggregate, ""));
  const own = (first, other) => {
    const found = taken.has(first) ? other : first;
    taken.add(found);
    return found;
  };
  const args = params.split(",").map((p) => p.trim()).filter(Boolean);
  if (annotations.includes("@paginated") || /^\w+\[\]/.test(result)) return args.length ? '@post({path: "/search", status: 200})' : "@get";
  if (args.length === 0) return `@get("/${action}")`;
  const key = args[0] === "id" ? "/{id}" : args[0] === "@natural id" ? naturalId.map((field) => `/{${field}}`).join("") : null;
  if (!key) return own("@post", `@post("/${action}")`);
  if (args.length === 1 && !annotations.includes("@transition")) {
    if (/^(delete|remove)/.test(name)) return `@delete("${key}")`;
    if (/^\w+\?/.test(result) || /^(get|find|read|load)/.test(name)) return `@get("${key}")`;
  }
  if (args[1] === aggregate || /^update/.test(name)) return own(`@put("${key}")`, `@put("${key}/${action}")`);
  return `@post({path: "${key}/${action}", status: 200})`;
}

// the fields of an entity with @naturalId, in order
function naturalIdOf(aggregate) {
  const entity = new RegExp(`^entity\\s+${aggregate}\\b[^{]*\\{([\\s\\S]*?)^\\}`, "m").exec(text);
  return [...(entity?.[1] ?? "").matchAll(/@naturalId\s+(?:@\w+(?:\([^)]*\))?\s+)*(\w+)/g)].map((m) => m[1]);
}

if (step === "--http") {
  const service = /((?:^@.*\n)*)^service\s+\w+\s+for\s+\((\w+)[^)]*\)\s*\{\n([\s\S]*?)^\}/gm;
  text = text.replace(service, (whole, head, aggregate, body) => {
    const ui = /^@ui\("([^"]+)"\)/m.exec(head);
    if (!ui || head.includes("@rest")) return whole;
    let annotations = "";
    const taken = new Set();
    const lines = body.split("\n").flatMap((line) => {
      const method = /^(\s*)(\w+)\(([^)]*)\)\s*(.*)$/.exec(line);
      if (!method) {
        if (line.trim().startsWith("@")) annotations += line;
        return [line];
      }
      const own = annotations;
      annotations = "";
      const [, indent, name, params, result] = method;
      return own.includes("@listener") || /@(get|post|put|patch|delete)\b/.test(own) ? [line] : [indent + http({ name, params, result, annotations: own, aggregate, naturalId: naturalIdOf(aggregate) }, taken), line];
    });
    return `@rest("${ui[1]}")\n${whole.replace(body, () => lines.join("\n"))}`;
  });
}
writeFileSync(file, text);
