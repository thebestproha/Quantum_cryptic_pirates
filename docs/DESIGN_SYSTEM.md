# Design system

## Visual direction

The interface uses a near-black navy canvas, restrained cyan and electric-blue
accents, low-contrast borders, and compact information density inspired by
scientific and developer tools. Color and layout support the workbench rather
than imitating a generic analytics dashboard. Quantum diagrams must communicate
real application state; decorative imagery is not a substitute for a working
visualization.

## Tokens

Global tokens live in `src/styles/index.css` as CSS custom properties:

- Canvas, sidebar, panel, and raised-panel surfaces.
- Primary, secondary, and muted text.
- Cyan, blue, violet, and success accents.
- A compact typography scale for interface text.
- Small, medium, and large corner radii.
- Panel shadow.
- Four-pixel-based spacing scale.

Change a token once to update the application consistently. Prefer semantic
tokens over local hex values in new components.

## Reusable components

The shared primitives in `src/components/ui/` are available to feature teams:

- `Button` and `ButtonLink`: consistent primary, secondary, and ghost actions.
- `Panel`: shared semantic section surface.
- `StatusIndicator`: ready, in-progress, planned, and error states.
- `TextField`: labeled input with helper and validation text.
- `Tooltip`: hover- and keyboard-focusable descriptive hint.
- `Tabs`: keyboard-navigable tab list and selected panel.
- `Dialog`: native modal dialog with a controlled open state.

The shell establishes navigation, breadcrumb context, and module status. Keep
feature-specific controls inside their owning module and extend these primitives
only when a shared behavior is demonstrated.

Use real links for navigation. Controls that are not implemented must not be
presented as interactive. Provide visible keyboard focus, descriptive labels,
and appropriate empty, loading, and error states. The module pages explicitly
show calculated quantum results from the shared engine or compiler, or explain
when a feature is unavailable. Never present fabricated results or imply
quantum-hardware execution. The overview's four-representation roadmap is
informational, not a visualization of calculated state.

## Responsive layout

The shell is designed for presentation screens at 1366px and wider, with
breakpoints at 1100px, 760px, and 460px. On narrow screens the icon navigation
retains descriptive accessible labels. Preserve usable navigation and content
hierarchy when the canvas narrows; do not make a visualization's correctness
depend on screen size.

## Contrast and accessibility

Muted text uses a brighter neutral against the dark canvas; avoid low-contrast
microcopy and do not use color alone to communicate status. Keep native keyboard
focus indicators visible. Shared inputs expose their labels and validation
descriptions, tabs implement arrow/Home/End navigation, and dialogs use the
browser's native modal behavior.

## Motion

Use CSS transitions for simple hover and focus feedback. Anime.js is available
for future advanced state and circuit transitions. Respect
`prefers-reduced-motion`. The simulator determines destination values before
any animation begins.
