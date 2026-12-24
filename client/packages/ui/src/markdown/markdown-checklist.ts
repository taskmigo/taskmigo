// Lexical positions the clickable marker on the list item. Static Markdown
// uses the same marker on an aria-hidden span beside the disabled input.
export const taskItem = "relative list-none ps-7";
const marker = "before:absolute before:start-0 before:top-0.5 before:size-5 before:rounded-sm";
export const checkedMarker =
  marker + " before:bg-primary before:text-center before:leading-5 before:text-primary-foreground before:content-['✓']";
export const uncheckedMarker = marker + " before:border before:border-foreground before:content-['']";
