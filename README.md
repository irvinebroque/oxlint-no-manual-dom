# oxlint-no-manual-dom

An Oxlint plugin that forbids imperative DOM assembly (`document.createElement`, `appendChild`, `replaceChildren`, and `innerHTML` writes) in declarative UI modules.

## The Problem

Mixing imperative DOM manipulation into React or other declarative component trees bypasses the framework's reconciler and security boundaries:

- **XSS vulnerabilities via `innerHTML`**: Writing raw strings into `element.innerHTML` parses untrusted HTML directly in the browser without escaping or sanitization.
- **Reconciliation and hydration corruption**: Nodes inserted with `appendChild` or wiped with `replaceChildren` leave React's virtual DOM out of sync with the real DOM, triggering `NotFoundError: Failed to execute 'removeChild' on 'Node'` crashes on re-render or unmount.
- **Scattered escape hatches**: Ad-hoc `document.createElement()` calls inside route or view modules bypass shared components, design-system styling, accessibility attributes, and SSR compatibility. When an imperative bridge (such as a map, chart, or canvas widget) is genuinely required, it should be encapsulated in a dedicated shared component or hook.

## Problematic Code

### Writing to `innerHTML`

```tsx
element.innerHTML = '<span>Updated</span>';
element['innerHTML'] = htmlString;
element.innerHTML += '<br />';
```

### Appending or replacing child nodes imperatively

```tsx
container.appendChild(child);
container['appendChild'](child);
container?.replaceChildren(nextChild);
```

### Constructing elements via `document.createElement`

```tsx
const link = document.createElement('a');
const anchor = document['createElement']('a');
```

## Safe Alternatives

### Render declaratively with JSX

```tsx
export function BadgeList({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
```

### Encapsulate third-party imperative widgets in a dedicated hook or component

Keep imperative DOM integration out of route and feature modules by isolating it behind a reviewed shared component or hook (and excluding that module via Oxlint `overrides` if needed):

```tsx
import { useMapWidget } from '../hooks/use-map-widget';

export function PlacesView({ markers }: { markers: Marker[] }) {
  const containerRef = useMapWidget(markers);
  return <div ref={containerRef} />;
}
```

### Reading `innerHTML` or calling `React.createElement`

Reading `element.innerHTML` and calling non-`document` `createElement` functions (such as `React.createElement`) are unaffected:

```tsx
const snapshot = element.innerHTML;
const node = React.createElement('div', null, 'Hello');
```

## Usage

Install the plugin alongside `oxlint`:

```sh
npm install -D oxlint oxlint-no-manual-dom
```

Add it to your `.oxlintrc.json`:

```json
{
  "jsPlugins": ["oxlint-no-manual-dom"],
  "rules": {
    "oxlint-no-manual-dom/no-manual-dom": "error"
  }
}
```

To allow low-level DOM bridge hooks while enforcing declarative rendering across routes and views, scope the rule with `overrides`:

```json
{
  "jsPlugins": ["oxlint-no-manual-dom"],
  "overrides": [
    {
      "files": ["src/routes/**/*.tsx", "src/components/**/*.tsx"],
      "rules": {
        "oxlint-no-manual-dom/no-manual-dom": "error"
      }
    }
  ]
}
```

You can also import the rule definition directly to compose it into a custom plugin:

```js
import { rule } from 'oxlint-no-manual-dom';

export default {
  meta: { name: 'my-plugin' },
  rules: {
    'no-manual-dom': rule,
  },
};
```

## Development

```sh
npm install
npm test
```

## License

MIT © Brendan Irvine-Broque — see [LICENSE](LICENSE).
