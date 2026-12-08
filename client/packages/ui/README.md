# @taskmigo/ui

Taskmigo's public React component API. Re-export unmodified primitives from `@taskmigo/shadcn`; compose product-specific components only when needed. The shared theme owns semantic tokens and shared source registration, not application or test directory knowledge. Each application owns Tailwind compilation and its application-specific sources.

Both Next.js and Vite applications import this package directly and execute React. The authorization application owns its native form; Spring Security owns authentication, CSRF and OAuth. The initial static-rendering comparison fixture has been removed in favor of testing the actual browser application.
