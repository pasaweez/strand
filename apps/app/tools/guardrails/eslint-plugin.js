// Strand's ESLint rules for the dashboard: UI comes from shadcn components,
// and every size and color from Tailwind's scale and the theme tokens.

/** Raw elements a shadcn component replaces, with the one to use. */
const RAW_ELEMENTS = {
  button: "Button",
  label: "Label",
  input: "Input",
  select: "Select",
  textarea: "Textarea",
  table: "Table",
  dialog: "Dialog",
};

/** A JSX attribute's value when it is a plain string: `type="hidden"` or `type={"hidden"}`. */
function stringAttribute(node, name) {
  const attr = node.attributes.find((a) => a.type === "JSXAttribute" && a.name.name === name);
  const value = attr?.value?.type === "JSXExpressionContainer" ? attr.value.expression : attr?.value;
  return value?.type === "Literal" && typeof value.value === "string" ? value.value : undefined;
}

const noRawElements = {
  meta: {
    type: "problem",
    docs: { description: "Use the shadcn component instead of a raw form or table element." },
    messages: { raw: "Use the shadcn <{{component}}> instead of a raw <{{element}}> (shadcn add {{slug}})." },
    schema: [],
  },
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== "JSXIdentifier") return;
        const element = node.name.name;
        const component = RAW_ELEMENTS[element];
        if (!component) return;
        // A hidden input carries form data and shows nothing.
        if (element === "input" && stringAttribute(node, "type") === "hidden") return;
        context.report({ node, messageId: "raw", data: { element, component, slug: component.toLowerCase() } });
      },
    };
  },
};

const noStyleProp = {
  meta: {
    type: "problem",
    docs: { description: "Style with Tailwind classes, not inline styles." },
    messages: { style: "No inline styles: use Tailwind classes and the theme tokens." },
    schema: [],
  },
  create(context) {
    return {
      JSXAttribute(node) {
        if (node.name.name === "style") context.report({ node, messageId: "style" });
      },
    };
  },
};

/** The utility of a class, after its variants (`md:`, `data-[state=open]:`, `[&_svg]:`). */
function utility(token) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < token.length; i++) {
    const char = token[i];
    if (char === "[" || char === "(") depth++;
    else if (char === "]" || char === ")") depth--;
    else if (char === ":" && depth === 0) start = i + 1;
  }
  return token.slice(start);
}

/**
 * An arbitrary value in a utility: `p-[13px]`, `bg-(--brand)`, `text-sm/[17px]`,
 * `[mask-type:luminance]`, or a template part that opens one (`w-[${x}px]`).
 */
const ARBITRARY = /^!?\[[\w-]+:|[-/][[(]/;

/**
 * Whether `text` reads as a class list rather than copy: Tailwind classes have
 * no capital letters outside brackets and parentheses.
 */
function looksLikeClasses(text) {
  return !/[A-Z]/.test(text.replace(/\[[^\]]*\]|\([^)]*\)/g, ""));
}

function arbitraryValues(text) {
  if (!looksLikeClasses(text)) return [];
  return text.split(/\s+/).filter((token) => token && ARBITRARY.test(utility(token)));
}

const noArbitraryValues = {
  meta: {
    type: "problem",
    docs: { description: "Take sizes and colors from Tailwind's scale and the theme tokens." },
    messages: {
      arbitrary: "No arbitrary Tailwind value ({{value}}): use the scale or a theme token.",
    },
    schema: [],
  },
  create(context) {
    function check(node, text) {
      for (const value of arbitraryValues(text)) context.report({ node, messageId: "arbitrary", data: { value } });
    }
    return {
      Literal(node) {
        if (typeof node.value === "string") check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

export default {
  meta: { name: "strand" },
  rules: {
    "no-raw-elements": noRawElements,
    "no-style-prop": noStyleProp,
    "no-arbitrary-values": noArbitraryValues,
  },
};
