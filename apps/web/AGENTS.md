## UI conventions

Use the primitives in `src/components/ui/` when building pages. Style them with semantic tokens from `src/index.css`. Define colors for both themes there and avoid raw palette classes in components.

Use toasts for action feedback and ConfirmDialog for destructive actions. Avoid browser alert and confirm calls. Use Skeleton while content loads and EmptyState when a list has no items. LoginPage is the reference for form controls, labels, and keyboard focus.
